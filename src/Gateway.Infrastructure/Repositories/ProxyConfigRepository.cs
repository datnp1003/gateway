using Microsoft.EntityFrameworkCore;
using Gateway.Domain.Entities;
using Gateway.Domain.Interfaces;
using Gateway.Infrastructure.Data;

namespace Gateway.Infrastructure.Repositories;

public class ProxyConfigRepository : IProxyConfigRepository
{
    private readonly GatewayDbContext _db;

    public ProxyConfigRepository(GatewayDbContext db) => _db = db;

    public async Task<List<ProxyGroup>> GetAllGroupsAsync(CancellationToken ct = default) =>
        await GroupsWithEndpoints().ToListAsync(ct);

    public async Task<ProxyGroup?> GetGroupByIdAsync(Guid id, CancellationToken ct = default) =>
        await GroupsWithEndpoints().FirstOrDefaultAsync(g => g.Id == id, ct);

    public async Task<ProxyGroup> CreateGroupAsync(ProxyGroup group, CancellationToken ct = default)
    {
        group.Id = Guid.NewGuid();
        group.CreatedAt = DateTime.UtcNow;
        group.UpdatedAt = DateTime.UtcNow;
        _db.Groups.Add(group);
        await _db.SaveChangesAsync(ct);
        return group;
    }

    public async Task<ProxyGroup> UpdateGroupAsync(ProxyGroup group, CancellationToken ct = default)
    {
        var existing = await _db.Groups.FindAsync([group.Id], ct)
            ?? throw new KeyNotFoundException($"Group {group.Id} not found");
        existing.Name = group.Name;
        existing.Path = group.Path;
        existing.Description = group.Description;
        existing.IsEnabled = group.IsEnabled;
        existing.BlockedIpRanges = group.BlockedIpRanges;
        existing.AllowedIpRanges = group.AllowedIpRanges;
        existing.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return existing;
    }

    public async Task DeleteGroupAsync(Guid id, CancellationToken ct = default)
    {
        var group = await _db.Groups.FindAsync([id], ct)
            ?? throw new KeyNotFoundException($"Group {id} not found");
        _db.Groups.Remove(group);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<List<ProxyEndpoint>> GetEndpointsByGroupAsync(Guid groupId, CancellationToken ct = default) =>
        await EndpointsWithRules().Where(e => e.GroupId == groupId).ToListAsync(ct);

    public async Task<ProxyEndpoint> CreateEndpointAsync(ProxyEndpoint endpoint, CancellationToken ct = default)
    {
        endpoint.Id = Guid.NewGuid();
        endpoint.CreatedAt = DateTime.UtcNow;
        endpoint.UpdatedAt = DateTime.UtcNow;
        _db.Endpoints.Add(endpoint);
        await _db.SaveChangesAsync(ct);
        return endpoint;
    }

    public async Task<ProxyEndpoint> UpdateEndpointAsync(ProxyEndpoint endpoint, CancellationToken ct = default)
    {
        var existing = await _db.Endpoints.FindAsync([endpoint.Id], ct)
            ?? throw new KeyNotFoundException($"Endpoint {endpoint.Id} not found");
        existing.Name = endpoint.Name;
        existing.PathPattern = endpoint.PathPattern;
        existing.Destination = endpoint.Destination;
        existing.RemovePrefix = endpoint.RemovePrefix;
        existing.RequiresAuth = endpoint.RequiresAuth;
        existing.IsEnabled = endpoint.IsEnabled;
        existing.RateLimitPerMinute = endpoint.RateLimitPerMinute;
        existing.BlockedIpRanges = endpoint.BlockedIpRanges;
        existing.AllowedIpRanges = endpoint.AllowedIpRanges;
        existing.RestrictToApiRules = endpoint.RestrictToApiRules;
        existing.StrippedRequestHeaders = endpoint.StrippedRequestHeaders;
        existing.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return existing;
    }

    public async Task DeleteEndpointAsync(Guid id, CancellationToken ct = default)
    {
        var ep = await _db.Endpoints.FindAsync([id], ct)
            ?? throw new KeyNotFoundException($"Endpoint {id} not found");
        _db.Endpoints.Remove(ep);
        await _db.SaveChangesAsync(ct);
    }

    // No tracking: this feeds the live proxy snapshot, so a context that loaded an
    // endpoint earlier must not hand back its stale copy and re-open a locked API.
    public async Task<List<ProxyEndpoint>> GetAllEnabledEndpointsAsync(CancellationToken ct = default) =>
        await _db.Endpoints
            .AsNoTracking()
            .Include(e => e.Group)
            .Include(e => e.ApiRules)
            .Where(e => e.IsEnabled && e.Group.IsEnabled)
            .ToListAsync(ct);

    public async Task<ProxyEndpoint?> GetEndpointByIdAsync(Guid id, CancellationToken ct = default) =>
        await EndpointsWithRules().FirstOrDefaultAsync(e => e.Id == id, ct);

    public async Task<EndpointApiRule> CreateApiRuleAsync(EndpointApiRule rule, CancellationToken ct = default)
    {
        rule.Id = Guid.NewGuid();
        rule.CreatedAt = DateTime.UtcNow;
        rule.UpdatedAt = DateTime.UtcNow;
        _db.ApiRules.Add(rule);
        await _db.SaveChangesAsync(ct);
        return rule;
    }

    // The rule must be one this context loaded, so only changed columns are written.
    public async Task<EndpointApiRule> UpdateApiRuleAsync(EndpointApiRule rule, CancellationToken ct = default)
    {
        rule.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return rule;
    }

    public async Task DeleteApiRuleAsync(EndpointApiRule rule, CancellationToken ct = default)
    {
        _db.ApiRules.Remove(rule);
        await _db.SaveChangesAsync(ct);
    }

    private IQueryable<ProxyGroup> GroupsWithEndpoints() =>
        _db.Groups.Include(g => g.Endpoints).ThenInclude(e => e.ApiRules.OrderBy(r => r.Path).ThenBy(r => r.Method));

    private IQueryable<ProxyEndpoint> EndpointsWithRules() =>
        _db.Endpoints.Include(e => e.ApiRules.OrderBy(r => r.Path).ThenBy(r => r.Method));
}
