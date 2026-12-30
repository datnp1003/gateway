// Full endpoint payload for PUT (avoid clearing unset fields).
// restrictToApiRules and strippedRequestHeaders are left out on purpose: `ep` can be one
// polling interval old, so echoing them back could reopen an endpoint locked in another tab.
export function buildFullPayload(ep, overrides) {
  return {
    groupId:            ep.groupId,
    name:               ep.name,
    pathPattern:        ep.pathPattern,
    destination:        ep.destination,
    removePrefix:       ep.removePrefix ?? null,

    isEnabled:          ep.isEnabled ?? true,
    rateLimitPerMinute: ep.rateLimitPerMinute ?? null,
    blockedIpRanges:    ep.blockedIpRanges ?? null,
    allowedIpRanges:    ep.allowedIpRanges ?? null,
    ...overrides,
  }
}
