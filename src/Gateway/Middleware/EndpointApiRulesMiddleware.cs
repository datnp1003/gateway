using Gateway.Domain.Interfaces;
using Gateway.Infrastructure.Services;
using Microsoft.AspNetCore.Http.Features;

namespace Gateway.Middleware;

/// <summary>
/// Locks an endpoint down to its listed APIs. The endpoint is taken from the YARP
/// route that actually matched (never from a path prefix), and the path is compared
/// verbatim with no normalization: anything spelled differently from the rule is refused.
/// </summary>
public sealed class EndpointApiRulesMiddleware
{
    private readonly RequestDelegate _next;
    private readonly EndpointPolicySnapshot _policySnapshot;
    private readonly ILogBuffer _logBuffer;

    public EndpointApiRulesMiddleware(RequestDelegate next, EndpointPolicySnapshot policySnapshot, ILogBuffer logBuffer)
    {
        _next = next;
        _policySnapshot = policySnapshot;
        _logBuffer = logBuffer;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var route = context.GetEndpoint()?.Metadata.GetMetadata<Yarp.ReverseProxy.Model.RouteModel>();
        if (route is null)
        {
            await _next(context);
            return;
        }

        var entry = route.Config.Metadata is { } metadata &&
                    metadata.TryGetValue("gateway.endpoint_id", out var id) && Guid.TryParse(id, out var endpointId)
            ? _policySnapshot.Find(endpointId)
            : null;
        if (entry is null)
        {
            await Reject(context, StatusCodes.Status404NotFound, "Not found");
            return;
        }

        var endpoint = entry.Endpoint;
        if (!endpoint.RestrictToApiRules)
        {
            await _next(context);
            return;
        }

        var rawTarget = context.Features.Get<IHttpRequestFeature>()?.RawTarget ?? string.Empty;
        var queryStart = rawTarget.IndexOf('?');
        var rawPath = queryStart < 0 ? rawTarget : rawTarget[..queryStart];
        var decodedPath = context.Request.PathBase.Value + context.Request.Path.Value;
        var groupPrefix = "/" + endpoint.Group.Path.Trim('/');

        var pathRules = endpoint.ApiRules
            .Where(rule => rawPath.Length > 0
                && string.Equals(rawPath, groupPrefix + rule.Path, StringComparison.Ordinal)
                && string.Equals(decodedPath, rawPath, StringComparison.Ordinal))
            .ToList();

        var match = pathRules.Find(rule => string.Equals(rule.Method, context.Request.Method, StringComparison.Ordinal));
        if (match is { IsEnabled: true })
        {
            await _next(context);
            return;
        }

        var allowed = pathRules.Where(rule => rule.IsEnabled).Select(rule => rule.Method).Order(StringComparer.Ordinal).ToList();
        if (match is null && allowed.Count > 0)
        {
            context.Response.Headers.Allow = string.Join(", ", allowed);
            await Reject(context, StatusCodes.Status405MethodNotAllowed, "Method not allowed");
            return;
        }

        await Reject(context, StatusCodes.Status404NotFound, "Not found");
    }

    private async Task Reject(HttpContext context, int statusCode, string message)
    {
        var path = context.Request.Path;
        var clientIp = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        context.Items[ProxyAttemptProvenance.GatewayRejectedKey] = true;
        _logBuffer.AddWarning(
            $"API not open ({statusCode}): {clientIp} → {context.Request.Method} {path}",
            path: path, method: context.Request.Method, clientIp: clientIp);
        context.Response.StatusCode = statusCode;
        await context.Response.WriteAsJsonAsync(new { error = message });
    }
}
