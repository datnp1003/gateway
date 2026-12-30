using Gateway.Domain.Entities;

namespace Gateway.Infrastructure.Services;

/// <summary>
/// Immutable in-memory view of the enabled endpoints and their access policies.
/// Rebuilt atomically on every YARP sync (startup + each CRUD change) so the
/// per-request access-policy middleware never queries the database. Entries are
/// ordered longest-prefix-first to mirror YARP's most-specific-route-wins.
/// </summary>
public sealed class EndpointPolicySnapshot
{
    public sealed record Entry(string Prefix, ProxyEndpoint Endpoint, IReadOnlyList<string> StrippedHeaders);

    private sealed record State(IReadOnlyList<Entry> Entries, IReadOnlyDictionary<Guid, Entry> ById);

    private volatile State _state = new(Array.Empty<Entry>(), new Dictionary<Guid, Entry>());

    public IReadOnlyList<Entry> Entries => _state.Entries;

    /// <summary>Entry of the endpoint a matched YARP route belongs to, or null.</summary>
    public Entry? Find(Guid endpointId) => _state.ById.GetValueOrDefault(endpointId);

    public void Update(IEnumerable<ProxyEndpoint> endpoints)
    {
        var entries = endpoints
            .Select(e => new Entry(BuildMatchPrefix(e), e, ParseHeaderNames(e.StrippedRequestHeaders)))
            .OrderByDescending(e => e.Prefix.Length)
            .ToList();
        _state = new State(entries, entries.ToDictionary(e => e.Endpoint.Id));
    }

    /// <summary>Splits a comma/newline separated header list.</summary>
    public static string[] ParseHeaderNames(string? raw) =>
        raw?.Split([',', '\n', '\r'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries) ?? [];

    /// <summary>Public path prefix served by an endpoint: /{group.Path}{PathPattern minus catch-all}.</summary>
    private static string BuildMatchPrefix(ProxyEndpoint endpoint)
    {
        var groupPath = endpoint.Group?.Path?.Trim('/') ?? string.Empty;

        var pattern = endpoint.PathPattern ?? string.Empty;
        var catchAllIdx = pattern.IndexOf("{**", StringComparison.Ordinal);
        var patternPrefix = catchAllIdx >= 0
            ? pattern[..catchAllIdx].TrimEnd('/')
            : pattern.TrimEnd('/');

        var fullPrefix = string.IsNullOrEmpty(patternPrefix)
            ? $"/{groupPath}"
            : $"/{groupPath}{patternPrefix}";
        return "/" + fullPrefix.TrimStart('/');
    }
}
