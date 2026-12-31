// A rule stores only the part after the group ("/v1/models"); people see and copy the
// full public path ("/ai/v1/models"). These three functions are the only conversion.

/** "ai", "/ai" and "/ai/" all become "/ai". */
export function groupPrefix(groupPath) {
  const slug = (groupPath ?? "").replace(/^\/+|\/+$/g, "")
  return slug && `/${slug}`
}

export function joinGroupPath(groupPath, path) {
  return groupPrefix(groupPath) + path
}

/**
 * Drops the group part when someone pastes the full public path into a field that
 * already shows it. Matches whole segments only: "/ai" is not removed from "/ai-old/x".
 */
export function splitGroupPath(groupPath, value) {
  const prefix = groupPrefix(groupPath)
  return prefix && value.startsWith(`${prefix}/`) ? value.slice(prefix.length) : value
}

/** Turns a pasted public URL or full path into the part a rule stores. */
export function pastedRulePath(groupPath, text) {
  return splitGroupPath(groupPath, text.trim().replace(/^https?:\/\/[^/?#]+/i, ""))
}

/** Public URL of an endpoint, without its trailing catch-all ("/v1/{**catch-all}" → "/v1"). */
export function publicEndpointUrl(origin, groupPath, pathPattern) {
  return origin.replace(/\/+$/, "") + joinGroupPath(groupPath, pathPattern).replace(/\/\{\*\*?[^}]+\}$/, "")
}
