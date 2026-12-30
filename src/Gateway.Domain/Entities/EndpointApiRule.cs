namespace Gateway.Domain.Entities;

/// <summary>One method + exact path an endpoint exposes while RestrictToApiRules is on.</summary>
public class EndpointApiRule
{
    public Guid Id { get; set; }
    public Guid EndpointId { get; set; }
    public string Method { get; set; } = string.Empty;
    /// <summary>Path after the group path, e.g. "/v1/messages".</summary>
    public string Path { get; set; } = string.Empty;
    public bool IsEnabled { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
