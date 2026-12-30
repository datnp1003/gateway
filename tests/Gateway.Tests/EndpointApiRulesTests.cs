using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using Gateway.Domain.Interfaces;
using Gateway.Infrastructure.Data;
using Gateway.Infrastructure.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit.Abstractions;

namespace Gateway.Tests;

/// <summary>
/// Per-API lock: only listed method + exact path reach the backend. Runs the gateway
/// on real Kestrel, because HttpClient and TestServer normalize paths before sending.
/// </summary>
public class EndpointApiRulesTests : IClassFixture<WebApplicationFactory<Program>>, IAsyncLifetime
{
    private const string CatchAll = "/{**catch-all}";
    private const string V1CatchAll = "/v1/{**catch-all}";

    private static readonly (string Method, string Path)[] AiApis =
    [
        ("POST", "/v1/messages"), ("POST", "/v1/messages/count_tokens"), ("POST", "/v1/responses"),
        ("POST", "/v1/responses/compact"), ("POST", "/v1/chat/completions"), ("GET", "/v1/models")
    ];

    private readonly WebApplicationFactory<Program> _root;
    private readonly ITestOutputHelper _output;
    private readonly TestDatabase _database = new();
    private readonly ConcurrentQueue<Received> _received = new();
    private readonly TaskCompletionSource _lastChunkGate = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private WebApplication _backend = null!;
    private WebApplicationFactory<Program> _factory = null!;
    private HttpClient _client = null!;

    private sealed record Received(string Method, string Path, string Query, Dictionary<string, string[]> Headers);
    private sealed record Endpoint(string Id, string GroupId);

    public EndpointApiRulesTests(WebApplicationFactory<Program> factory, ITestOutputHelper output)
    {
        _root = factory;
        _output = output;
    }

    public async Task InitializeAsync()
    {
        var builder = WebApplication.CreateBuilder();
        builder.Logging.ClearProviders();
        _backend = builder.Build();
        _backend.Urls.Add("http://127.0.0.1:0");
        _backend.Run(async context =>
        {
            _received.Enqueue(new Received(
                context.Request.Method, context.Request.Path.Value!, context.Request.QueryString.Value ?? "",
                context.Request.Headers.ToDictionary(h => h.Key, h => h.Value.Select(v => v ?? "").ToArray(), StringComparer.OrdinalIgnoreCase)));
            if (context.Request.Query.ContainsKey("sse"))
            {
                context.Response.ContentType = "text/event-stream";
                await context.Response.WriteAsync("data: first\n\n");
                await context.Response.Body.FlushAsync();
                await _lastChunkGate.Task.WaitAsync(TimeSpan.FromSeconds(20));
                await context.Response.WriteAsync("data: last\n\n");
                return;
            }
            await context.Response.WriteAsync("backend");
        });
        await _backend.StartAsync();

        _factory = CreateFactory(devBypass: true);
        _factory.UseKestrel(0);
        _factory.StartServer();
        _client = _factory.CreateClient();
    }

    public async Task DisposeAsync()
    {
        _lastChunkGate.TrySetResult();
        _client.Dispose();
        await _factory.DisposeAsync();
        await _backend.DisposeAsync();
        _database.Dispose();
    }

    private WebApplicationFactory<Program> CreateFactory(bool devBypass) =>
        _root.WithWebHostBuilder(builder =>
        {
            _database.Configure(builder);
            builder.UseSetting("Authentication:DevBypass", devBypass ? "true" : "false");
            if (!devBypass)
            {
                builder.UseSetting("Authentication:Jwt:Secret", "unit-test-signing-secret-at-least-32-chars");
                builder.UseSetting("Authentication:Google:ClientId", "test-client-id");
                builder.UseSetting("Authentication:Google:ClientSecret", "test-client-secret");
                builder.UseSetting("Authentication:AllowedEmails", "admin@example.com");
            }
            builder.ConfigureServices(services =>
            {
                var descriptor = services.SingleOrDefault(d => d.ServiceType == typeof(DbContextOptions<GatewayDbContext>));
                if (descriptor != null) services.Remove(descriptor);
                services.AddDbContext<GatewayDbContext>(options => options.UseNpgsql(_database.ConnectionString));
            });
        });

    // ─── 1. Default endpoints keep behaving as before ───

    [Fact]
    public async Task UnrestrictedEndpoint_ForwardsAnyPath_WithUnchangedForwardedHeaders()
    {
        var endpoint = await CreateEndpointAsync("9r", CatchAll);
        var listed = await GetEndpointAsync(endpoint);
        Assert.False(listed.GetProperty("restrictToApiRules").GetBoolean());
        Assert.Equal(JsonValueKind.Null, listed.GetProperty("strippedRequestHeaders").ValueKind);

        foreach (var target in new[] { "/9r/anything", "/9r/v1/web/fetch", "/9R/V1/Messages", "/9r/v1/messages/" })
            Assert.Equal(200, await RawAsync("DELETE", target, "X-Forwarded-For: 203.0.113.9", "Authorization: Bearer abc"));

        Assert.Equal(4, _received.Count);
        var headers = _received.First().Headers;
        AssertLoopback(headers["X-Forwarded-For"]);
        Assert.Equal("http", Assert.Single(headers["X-Forwarded-Proto"]));
        Assert.Equal(_client.BaseAddress!.Authority, Assert.Single(headers["X-Forwarded-Host"]));
        Assert.Equal("Bearer abc", Assert.Single(headers["Authorization"]));
        Assert.Equal(new Uri(_backend.Urls.First()).Authority, Assert.Single(headers["Host"]));
    }

    // ─── 2. Main case ───

    [Theory]
    [InlineData(V1CatchAll)]
    [InlineData(CatchAll)]
    public async Task RestrictedEndpoint_OpensOnlyListedApis(string pattern)
    {
        await CreateLockedAiEndpointAsync(pattern);

        foreach (var (method, path) in AiApis)
        {
            Assert.Equal(200, await RawAsync(method, "/9r" + path));
            var received = _received.Last();
            Assert.Equal((method, path), (received.Method, received.Path));
        }

        var before = _received.Count;
        foreach (var target in new[] { "/9r/v1/v1/messages", "/9r/v1/web/fetch", "/9r/api/keys", "/9r/api/v1/messages" })
        {
            Assert.Equal(404, await RawAsync("POST", target));
            Assert.Equal(404, await RawAsync("GET", target));
        }
        Assert.Equal(before, _received.Count);
    }

    // ─── 3. Method, disabled rule, empty list ───

    [Fact]
    public async Task WrongMethod_Is405WithAllow_DisabledAndEmptyAre404()
    {
        var endpoint = await CreateEndpointAsync("9r", CatchAll, restrict: true);
        Assert.Equal(404, await RawAsync("POST", "/9r/v1/messages"));
        Assert.Equal(404, await RawAsync("GET", "/9r/"));

        await AddRuleAsync(endpoint, "post", "/v1/messages");
        await AddRuleAsync(endpoint, "GET", "/v1/messages");
        await AddRuleAsync(endpoint, "DELETE", "/v1/messages", enabled: false);
        await AddRuleAsync(endpoint, "GET", "/v1/off", enabled: false);

        var response = await _client.PutAsync("/9r/v1/messages", null);
        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
        Assert.Equal(["GET", "POST"], response.Content.Headers.Allow.Order());
        Assert.Contains("error", await response.Content.ReadAsStringAsync());

        // HEAD/OPTIONS do not follow GET; a lowercase method is not the listed one.
        Assert.Equal(405, await RawAsync("HEAD", "/9r/v1/messages"));
        Assert.Equal(405, await RawAsync("OPTIONS", "/9r/v1/messages"));
        Assert.Equal(405, await RawAsync("post", "/9r/v1/messages"));
        // A disabled method is "not there", not "wrong method".
        Assert.Equal(404, await RawAsync("DELETE", "/9r/v1/messages"));
        Assert.Equal(404, await RawAsync("GET", "/9r/v1/off"));
        Assert.Equal(404, await RawAsync("POST", "/9r/v1/off"));
        Assert.Empty(_received);

        await AddRuleAsync(endpoint, "OPTIONS", "/v1/messages");
        Assert.Equal(200, await RawAsync("OPTIONS", "/9r/v1/messages"));

        var warning = _factory.Services.GetRequiredService<ILogBuffer>().GetRecent(100);
        Assert.Contains(warning, entry => JsonSerializer.Serialize(entry).Contains("API not open (405)"));
    }

    // ─── 4. Disguised paths over a raw socket ───

    [Theory]
    [InlineData(V1CatchAll)]
    [InlineData(CatchAll)]
    public async Task DisguisedPaths_NeverReachBackend(string pattern)
    {
        await CreateLockedAiEndpointAsync(pattern);
        var authority = _client.BaseAddress!.Authority;
        string[] targets =
        [
            "/9R/v1/messages", "/9r/V1/messages", "/9r/v1/Messages", "/9r/v1/MESSAGES",
            "//9r/v1/messages", "/9r//v1/messages", "/9r/v1//messages",
            "/./9r/v1/messages", "/9r/./v1/messages", "/9r/v1/./messages",
            "/9r/v1/x/../messages", "/x/../9r/v1/messages", "/9r/v1/messages/../web/fetch", "/9r/v1/messages/..",
            "/9r/v1/%2e%2e/v1/messages", "/9r/v1/%2E/messages", "/9r/v1/messages/%2e%2e/web/fetch",
            "/9r/v1/messages/%2e%2e%2fweb%2ffetch",
            "/9r%2fv1/messages", "/9r/v1%2fmessages", "/9r/v1%2Fmessages",
            "/9r/v1%5cmessages", "/9r/v1\\messages", "/9r\\v1\\messages", "/9r/v1/messages/..\\web/fetch",
            "/9r/v1%252fmessages", "/9r/v1/messages%252f..", "/%2539r/v1/messages",
            "/%39r/v1/messages", "/9%72/v1/messages",
            "/9r/v1/%6d%65%73%73%61%67%65%73", "/9r/v1/message%73", "/9r/%76%31/messages",
            "/9r/v1/messages/", "/9r/v1/messages//",
            "/9r/v1/messages;x=1", "/9r;x=1/v1/messages", "/9r/v1;x=1/messages",
            "/9r/v1/messages%20", "/9r/v1/messages%3f", "/9r/v1/messages%23", "/9r/v1/messages%00",
            "/9r/v1/messages#x", "/9r/v1/messages%0d%0a",
            $"http://{authority}/9r/v1/messages",
        ];

        var failures = new List<string>();
        _output.WriteLine($"pattern {pattern}");
        _output.WriteLine("target | status | reached backend");
        foreach (var target in targets)
        {
            var before = _received.Count;
            var status = await RawAsync("POST", target);
            var reached = _received.Count > before;
            var shown = target.Replace(authority, "<gateway>");
            _output.WriteLine($"{shown} | {status} | {(reached ? "YES" : "no")}");
            // 400 = Kestrel refused the request line before the gateway saw it.
            if (reached || status is not (400 or 404)) failures.Add($"{shown} -> {status}, reached={reached}");
        }
        Assert.Empty(failures);
        Assert.Empty(_received);

        // Control: the same socket client does get the exact spelling through.
        Assert.Equal(200, await RawAsync("POST", "/9r/v1/messages"));
    }

    // ─── 5. Query string and streaming ───

    [Fact]
    public async Task OpenApi_KeepsQueryStringByteForByte()
    {
        await CreateLockedAiEndpointAsync(CatchAll);
        const string query = "?beta=true&x=%2F%20y&a=1&a=2&p=../..&q=%252e";

        Assert.Equal(200, await RawAsync("POST", "/9r/v1/messages" + query));

        var received = Assert.Single(_received);
        Assert.Equal("/v1/messages", received.Path);
        Assert.Equal(query, received.Query);
    }

    [Fact]
    public async Task OpenApi_StreamsFirstChunkBeforeBackendSendsLast()
    {
        await CreateLockedAiEndpointAsync(CatchAll);
        using var request = new HttpRequestMessage(HttpMethod.Post, "/9r/v1/messages?sse=1");
        using var response = await _client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead);
        using var reader = new StreamReader(await response.Content.ReadAsStreamAsync());

        Assert.Equal("data: first", await reader.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(10)));
        Assert.False(_lastChunkGate.Task.IsCompleted);
        _lastChunkGate.SetResult();
        Assert.Contains("data: last", await reader.ReadToEndAsync().WaitAsync(TimeSpan.FromSeconds(10)));
    }

    // ─── 6. Changes apply to the next request ───

    [Fact]
    public async Task RuleAndModeChanges_ApplyToTheNextRequest()
    {
        var endpoint = await CreateEndpointAsync("9r", CatchAll, restrict: true);
        var rule = await AddRuleAsync(endpoint, "POST", "/v1/messages");
        var ruleUrl = $"/api/management/endpoints/{endpoint.Id}/api-rules/{rule}";
        Assert.Equal(200, await RawAsync("POST", "/9r/v1/messages"));

        await PutOkAsync(ruleUrl, new { isEnabled = false });
        Assert.Equal(404, await RawAsync("POST", "/9r/v1/messages"));
        await PutOkAsync(ruleUrl, new { isEnabled = true });
        Assert.Equal(200, await RawAsync("POST", "/9r/v1/messages"));

        Assert.Equal(404, await RawAsync("GET", "/9r/other"));
        await PutOkAsync($"/api/management/endpoints/{endpoint.Id}", new { restrictToApiRules = false });
        Assert.Equal(200, await RawAsync("GET", "/9r/other"));
        await PutOkAsync($"/api/management/endpoints/{endpoint.Id}", new { restrictToApiRules = true });
        Assert.Equal(404, await RawAsync("GET", "/9r/other"));
        // An unrelated update leaves the lock on.
        await PutOkAsync($"/api/management/endpoints/{endpoint.Id}", new { name = "renamed" });
        Assert.Equal(404, await RawAsync("GET", "/9r/other"));

        await PutOkAsync(ruleUrl, new { path = "/v2/messages" });
        Assert.Equal(404, await RawAsync("POST", "/9r/v1/messages"));
        Assert.Equal(200, await RawAsync("POST", "/9r/v2/messages"));
        await PutOkAsync(ruleUrl, new { method = "PATCH" });
        Assert.Equal(405, await RawAsync("POST", "/9r/v2/messages"));
        Assert.Equal(200, await RawAsync("PATCH", "/9r/v2/messages"));

        // The group path is part of every rule.
        await PutOkAsync($"/api/management/groups/{endpoint.GroupId}", new { path = "ai" });
        Assert.Equal(404, await RawAsync("PATCH", "/9r/v2/messages"));
        Assert.Equal(200, await RawAsync("PATCH", "/ai/v2/messages"));

        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync(ruleUrl)).StatusCode);
        Assert.Equal(404, await RawAsync("PATCH", "/ai/v2/messages"));
    }

    // ─── 7. Header removal ───

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task StrippedHeaders_NeverReachBackend(bool restrict)
    {
        var endpoint = await CreateEndpointAsync("9r", CatchAll, restrict, stripped: "authorization, X-FORWARDED-FOR\nX-Api-Key,Cookie");
        if (restrict) await AddRuleAsync(endpoint, "POST", "/v1/messages");
        string[] headers =
        [
            "Authorization: Bearer abc", "X-Forwarded-For: 203.0.113.9", "x-api-key: k", "Cookie: a=b",
            "X-Other: keep", "Content-Type: application/json"
        ];

        Assert.Equal(200, await RawAsync("POST", "/9r/v1/messages", headers));
        var received = _received.Last().Headers;
        foreach (var name in new[] { "Authorization", "X-Forwarded-For", "X-Api-Key", "Cookie" })
            Assert.False(received.ContainsKey(name), $"{name} reached the backend");
        Assert.Equal("keep", Assert.Single(received["X-Other"]));
        Assert.Equal("http", Assert.Single(received["X-Forwarded-Proto"]));
        Assert.Equal("application/json", Assert.Single(received["Content-Type"]));

        // Not sent = unchanged, "" = cleared; both apply to the next request.
        await PutOkAsync($"/api/management/endpoints/{endpoint.Id}", new { name = "renamed" });
        Assert.Equal(200, await RawAsync("POST", "/9r/v1/messages", headers));
        Assert.False(_received.Last().Headers.ContainsKey("Authorization"));

        await PutOkAsync($"/api/management/endpoints/{endpoint.Id}", new { strippedRequestHeaders = "" });
        Assert.Equal(200, await RawAsync("POST", "/9r/v1/messages", headers));
        Assert.Equal("Bearer abc", Assert.Single(_received.Last().Headers["Authorization"]));
        AssertLoopback(_received.Last().Headers["X-Forwarded-For"]);
    }

    [Fact]
    public async Task RemovableTraceHeaders_NeverReachBackend()
    {
        var endpoint = await CreateEndpointAsync("9r", CatchAll);
        string[] headers = ["Request-Id: |abc123.1.", "Correlation-Context: user=alice"];

        Assert.Equal(200, await RawAsync("GET", "/9r/v1/models", headers));
        Assert.Equal("|abc123.1.", Assert.Single(_received.Last().Headers["Request-Id"]));

        await PutOkAsync($"/api/management/endpoints/{endpoint.Id}", new { strippedRequestHeaders = "REQUEST-ID,Correlation-Context" });
        Assert.Equal(200, await RawAsync("GET", "/9r/v1/models", headers));
        var received = _received.Last().Headers;
        Assert.False(received.ContainsKey("Request-Id"));
        Assert.False(received.ContainsKey("Correlation-Context"));
        // .NET carries Correlation-Context values on as baggage, which cannot be removed.
        Assert.Contains("alice", Assert.Single(received["baggage"]));
    }

    // ─── 8. Endpoints the prefix-based policy does not see ───

    [Theory]
    [InlineData("src", CatchAll, "/src/items/42", "/src/items/43")]
    [InlineData("assets", CatchAll, "/assets/items/42", "/assets/items/43")]
    [InlineData("health", CatchAll, "/health/items/42", "/health/items/43")]
    [InlineData("9r", "/items/{id}", "/9r/items/42", "/9r/items/43")]
    public async Task InternalLookingGroupsAndParameterPatterns_StayLocked(string group, string pattern, string open, string closed)
    {
        var endpoint = await CreateEndpointAsync(group, pattern, restrict: true);
        Assert.Equal(404, await RawAsync("GET", open));

        await AddRuleAsync(endpoint, "GET", "/items/42");
        Assert.Equal(200, await RawAsync("GET", open));
        Assert.Equal(405, await RawAsync("POST", open));
        Assert.Equal(404, await RawAsync("GET", closed));
        Assert.Single(_received);
    }

    [Fact]
    public async Task LockedEndpoints_DoNotLockTheDashboardOrAuthApi()
    {
        // Lock the seeded "api" group, whose routes sit next to the gateway's own /api paths.
        var endpoints = await _client.GetFromJsonAsync<JsonElement>("/api/management/endpoints");
        foreach (var endpoint in endpoints.EnumerateArray())
            await PutOkAsync($"/api/management/endpoints/{endpoint.GetProperty("id").GetString()}", new { restrictToApiRules = true });
        await CreateEndpointAsync("9r", CatchAll, restrict: true);

        Assert.Equal(404, await RawAsync("GET", "/api/auth/register"));
        Assert.Equal(200, await RawAsync("GET", "/"));
        Assert.Equal(200, await RawAsync("GET", "/health"));
        Assert.Equal(200, await RawAsync("GET", "/api/management/health"));
        Assert.NotEqual(404, await RawAsync("GET", "/api/auth/me"));
    }

    // ─── 9. A stale request context cannot re-open a locked API ───

    [Fact]
    public async Task SyncFromAnOlderScope_DoesNotRestoreStaleRules()
    {
        var endpoint = await CreateEndpointAsync("9r", CatchAll);
        var ruleId = Guid.Parse(await AddRuleAsync(endpoint, "POST", "/v1/messages"));
        var endpointId = Guid.Parse(endpoint.Id);

        using var older = _factory.Services.CreateScope();
        var loaded = await older.ServiceProvider.GetRequiredService<IProxyConfigRepository>().GetEndpointByIdAsync(endpointId);
        Assert.False(loaded!.RestrictToApiRules);
        Assert.True(Assert.Single(loaded.ApiRules).IsEnabled);

        await PutOkAsync($"/api/management/endpoints/{endpoint.Id}", new { restrictToApiRules = true });
        await PutOkAsync($"/api/management/endpoints/{endpoint.Id}/api-rules/{ruleId}", new { isEnabled = false });
        await older.ServiceProvider.GetRequiredService<IYarpConfigSyncService>().SyncFromDatabaseAsync();

        var entry = _factory.Services.GetRequiredService<EndpointPolicySnapshot>().Find(endpointId)!;
        Assert.True(entry.Endpoint.RestrictToApiRules);
        Assert.False(Assert.Single(entry.Endpoint.ApiRules).IsEnabled);
        Assert.Equal(404, await RawAsync("POST", "/9r/v1/messages"));
    }

    // ─── 10. Management API ───

    [Fact]
    public async Task ApiRuleEndpoints_RequireLogin()
    {
        using var factory = CreateFactory(devBypass: false);
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        var rules = $"/api/management/endpoints/{Guid.NewGuid()}/api-rules";
        var body = new { method = "GET", path = "/a" };

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(rules)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync(rules, body)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PutAsJsonAsync($"{rules}/{Guid.NewGuid()}", body)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.DeleteAsync($"{rules}/{Guid.NewGuid()}")).StatusCode);
    }

    [Fact]
    public async Task ApiRuleCrud_ValidatesAndScopesRulesToTheirEndpoint()
    {
        var endpoint = await CreateEndpointAsync("9r", CatchAll);
        var other = await CreateEndpointAsync("other", CatchAll);
        var rules = $"/api/management/endpoints/{endpoint.Id}/api-rules";

        var created = await _client.PostAsJsonAsync(rules, new { method = "post", path = "/v1/messages", isEnabled = false });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var rule = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("POST", rule.GetProperty("method").GetString());
        Assert.False(rule.GetProperty("isEnabled").GetBoolean());
        var ruleId = rule.GetProperty("id").GetString()!;

        object[] invalid =
        [
            new { path = "/a" }, new { method = "GET" }, new { method = "TRACE", path = "/a" }, new { method = "", path = "/a" },
            .. new[]
            {
                "", "a", "/a%20", "/a\\b", "/a?b=1", "/a#b", "/*", "/{id}", "/a b", "/a\n", "//a", "/a//b",
                "/.", "/a/..", "/./a", "/../a", "/é", "/" + new string('a', 500)
            }.Select(path => (object)new { method = "GET", path })
        ];
        foreach (var body in invalid)
        {
            var response = await _client.PostAsJsonAsync(rules, body);
            Assert.True(response.StatusCode == HttpStatusCode.BadRequest, $"{JsonSerializer.Serialize(body)} -> {response.StatusCode}");
            Assert.Contains("error", await response.Content.ReadAsStringAsync());
        }
        Assert.Equal(HttpStatusCode.BadRequest, (await _client.PutAsJsonAsync($"{rules}/{ruleId}", new { path = "/a/.." })).StatusCode);

        var second = await AddRuleAsync(endpoint, "GET", "/v1/messages");
        Assert.Equal(HttpStatusCode.Conflict, (await _client.PostAsJsonAsync(rules, new { method = "POST", path = "/v1/messages" })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await _client.PutAsJsonAsync($"{rules}/{second}", new { method = "POST" })).StatusCode);
        // Same method + path on another endpoint is a different rule.
        await AddRuleAsync(other, "POST", "/v1/messages");

        var foreign = $"/api/management/endpoints/{other.Id}/api-rules/{ruleId}";
        Assert.Equal(HttpStatusCode.NotFound, (await _client.PutAsJsonAsync(foreign, new { isEnabled = true })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.DeleteAsync(foreign)).StatusCode);
        var unknown = $"/api/management/endpoints/{Guid.NewGuid()}/api-rules";
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync(unknown)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.PostAsJsonAsync(unknown, new { method = "GET", path = "/a" })).StatusCode);

        var list = await _client.GetFromJsonAsync<JsonElement>(rules);
        Assert.Equal(2, list.GetArrayLength());
        Assert.Equal(2, (await GetEndpointAsync(endpoint)).GetProperty("apiRules").GetArrayLength());
        var groups = await _client.GetStringAsync("/api/management/groups");
        Assert.Contains("\"apiRules\":[{", groups);

        // Deleting the endpoint takes its rules with it.
        Assert.Equal(HttpStatusCode.NoContent, (await _client.DeleteAsync($"/api/management/endpoints/{endpoint.Id}")).StatusCode);
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GatewayDbContext>();
        Assert.False(await db.ApiRules.AnyAsync(r => r.EndpointId == Guid.Parse(endpoint.Id)));
        Assert.Equal(1, await db.ApiRules.CountAsync());
    }

    [Theory]
    [InlineData("Host")]
    [InlineData("content-length")]
    [InlineData("Transfer-Encoding")]
    [InlineData("Connection")]
    [InlineData("UPGRADE")]
    [InlineData("Content-Type")]
    [InlineData("bad header")]
    [InlineData("a:b")]
    [InlineData("traceparent", "trace header")]
    [InlineData("TraceParent", "trace header")]
    [InlineData("tracestate", "trace header")]
    [InlineData("TRACESTATE", "trace header")]
    [InlineData("baggage", "trace header")]
    [InlineData("Baggage", "trace header")]
    public async Task StrippedHeaderList_RejectsProtectedAndMalformedNames(string name, string? reason = null)
    {
        var endpoint = await CreateEndpointAsync("9r", CatchAll);

        var update = await _client.PutAsJsonAsync($"/api/management/endpoints/{endpoint.Id}", new { strippedRequestHeaders = "X-Ok," + name });
        Assert.Equal(HttpStatusCode.BadRequest, update.StatusCode);
        // The message names the offending header.
        var error = (await update.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error").GetString()!;
        Assert.Contains(name, error, StringComparison.OrdinalIgnoreCase);
        if (reason is not null) Assert.Contains(reason, error);

        var create = await _client.PostAsJsonAsync("/api/management/endpoints", new
        {
            groupId = endpoint.GroupId, name = "second", pathPattern = "/second", destination = "http://localhost:59999/", strippedRequestHeaders = name
        });
        Assert.Equal(HttpStatusCode.BadRequest, create.StatusCode);
        Assert.Equal(JsonValueKind.Null, (await GetEndpointAsync(endpoint)).GetProperty("strippedRequestHeaders").ValueKind);
    }

    // ─── 11. Migration ───

    [Fact]
    public async Task Migration_KeepsExistingDataAndLeavesEndpointsOpen()
    {
        using var database = new TestDatabase();
        var options = new DbContextOptionsBuilder<GatewayDbContext>().UseNpgsql(database.ConnectionString).Options;
        await using var db = new GatewayDbContext(options);
        await db.GetService<IMigrator>().MigrateAsync("20260916000000_AddClientIpToProxyRequestEvents");

        var groupId = Guid.NewGuid();
        var endpointId = Guid.NewGuid();
        var now = DateTime.UtcNow;
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO "Groups" ("Id", "Name", "Path", "IsEnabled", "CreatedAt", "UpdatedAt")
            VALUES ({groupId}, {"old"}, {"old"}, {true}, {now}, {now})
            """);
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO "Endpoints" ("Id", "GroupId", "Name", "PathPattern", "Destination", "RequiresAuth", "IsEnabled", "CreatedAt", "UpdatedAt")
            VALUES ({endpointId}, {groupId}, {"old-endpoint"}, {CatchAll}, {"http://localhost:5100/"}, {false}, {true}, {now}, {now})
            """);

        await db.Database.MigrateAsync();

        var endpoint = await db.Endpoints.Include(e => e.Group).Include(e => e.ApiRules).SingleAsync();
        Assert.Equal((endpointId, "old-endpoint", CatchAll, "http://localhost:5100/"),
            (endpoint.Id, endpoint.Name, endpoint.PathPattern, endpoint.Destination));
        Assert.Equal("old", endpoint.Group.Name);
        Assert.False(endpoint.RestrictToApiRules);
        Assert.Null(endpoint.StrippedRequestHeaders);
        Assert.Empty(endpoint.ApiRules);
        Assert.False(db.Database.HasPendingModelChanges());
    }

    // ─── Helpers ───

    // The test client's own address, not the spoofed one it sent.
    private static void AssertLoopback(string[] values) =>
        Assert.True(IPAddress.IsLoopback(IPAddress.Parse(Assert.Single(values))));

    private async Task CreateLockedAiEndpointAsync(string pattern)
    {
        var endpoint = await CreateEndpointAsync("9r", pattern, restrict: true);
        foreach (var (method, path) in AiApis)
            await AddRuleAsync(endpoint, method, path);
    }

    private async Task<Endpoint> CreateEndpointAsync(string groupPath, string pattern, bool restrict = false, string? stripped = null)
    {
        var group = await _client.PostAsJsonAsync("/api/management/groups", new { name = groupPath, path = groupPath });
        Assert.Equal(HttpStatusCode.Created, group.StatusCode);
        var groupId = (await group.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        var endpoint = await _client.PostAsJsonAsync("/api/management/endpoints", new
        {
            groupId, name = groupPath + "-svc", pathPattern = pattern, destination = _backend.Urls.First(),
            restrictToApiRules = restrict, strippedRequestHeaders = stripped
        });
        Assert.Equal(HttpStatusCode.Created, endpoint.StatusCode);
        return new Endpoint((await endpoint.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!, groupId);
    }

    private async Task<string> AddRuleAsync(Endpoint endpoint, string method, string path, bool enabled = true)
    {
        var response = await _client.PostAsJsonAsync($"/api/management/endpoints/{endpoint.Id}/api-rules", new { method, path, isEnabled = enabled });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
    }

    private async Task<JsonElement> GetEndpointAsync(Endpoint endpoint)
    {
        var all = await _client.GetFromJsonAsync<JsonElement>($"/api/management/endpoints?groupId={endpoint.GroupId}");
        return all.EnumerateArray().Single(e => e.GetProperty("id").GetString() == endpoint.Id);
    }

    private async Task PutOkAsync(string url, object body)
    {
        var response = await _client.PutAsJsonAsync(url, body);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    /// <summary>Sends the request target exactly as written and returns the status code.</summary>
    private async Task<int> RawAsync(string method, string target, params string[] headers)
    {
        var address = _client.BaseAddress!;
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(15));
        using var socket = new TcpClient();
        await socket.ConnectAsync(address.Host, address.Port, timeout.Token);
        await using var stream = socket.GetStream();
        var extra = string.Concat(headers.Select(header => header + "\r\n"));
        var request = $"{method} {target} HTTP/1.1\r\nHost: {address.Authority}\r\n{extra}Content-Length: 0\r\nConnection: close\r\n\r\n";
        await stream.WriteAsync(Encoding.UTF8.GetBytes(request), timeout.Token);
        using var reader = new StreamReader(stream);
        var response = await reader.ReadToEndAsync(timeout.Token);
        return int.Parse(response.Split(' ', 3)[1]);
    }
}
