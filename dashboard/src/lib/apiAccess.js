import { getAuthHeader } from "./auth.js"

export const API_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]
const FORBIDDEN_HEADERS = ["host", "content-length", "transfer-encoding", "connection", "upgrade", "content-type"]

// ── Display ───────────────────────────────────────────────────────────────────

/** State of an endpoint as text, so it never depends on colour alone. */
export function accessSummary(endpoint) {
  const rules = endpoint.apiRules ?? []
  const total = rules.length
  const open = rules.filter(rule => rule.isEnabled).length
  if (!endpoint.restrictToApiRules) return { state: "open", open, total, label: "Open · all APIs" }
  if (open === 0) return { state: "blocked", open, total, label: "Locked · nothing open" }
  return { state: "locked", open, total, label: `Locked · ${open} of ${total} ${total === 1 ? "API" : "APIs"} open` }
}

/** Public URL of a rule: origin + group path + rule path, exactly as the gateway compares it. */
export function publicApiUrl(origin, groupPath, path) {
  return `${origin.replace(/\/+$/, "")}/${groupPath.replace(/^\/+|\/+$/g, "")}${path}`
}

// ── Validation (the API validates again; these give an answer while typing) ───

/** Returns an error message, or "" when the method is accepted. */
export function validateMethod(method) {
  return API_METHODS.includes(method) ? "" : `Method must be one of ${API_METHODS.join(", ")}.`
}

/** Returns an error message, or "" when the path is accepted. */
export function validatePath(path) {
  if (!path) return "Path is required."
  if (!path.startsWith("/")) return "Path must start with /."
  if (path.length > 500) return "Path can have at most 500 characters."
  const bad = path.match(/[^A-Za-z0-9._~!$&'()+,;=:@/-]/u)
  if (bad) return `Path cannot contain ${/\s/.test(bad[0]) ? "spaces" : bad[0]}. Wildcards, query strings and encoded characters are not supported.`
  if (path.includes("//")) return "Path cannot contain //."
  if (path.split("/").some(part => part === "." || part === "..")) return "Path cannot contain . or .. segments."
  return ""
}

/** Accepts names separated by commas or new lines. Returns an error message, or "". */
export function validateHeaderNames(value) {
  if (value.length > 4000) return "The header list can have at most 4000 characters."
  for (const name of value.split(/[,\r\n]+/).map(part => part.trim()).filter(Boolean)) {
    if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) return `"${name}" is not a valid header name.`
    if (FORBIDDEN_HEADERS.includes(name.toLowerCase())) return `${name} cannot be removed: the request needs it.`
  }
  return ""
}

// ── API calls: each one sends only the fields being changed ───────────────────

async function send(url, method, body) {
  const res = await fetch(url, {
    method,
    headers: { ...(body && { "Content-Type": "application/json" }), ...getAuthHeader() },
    credentials: "include",
    body: body && JSON.stringify(body),
  })
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { /* plain-text response */ }
  if (!res.ok) throw new Error(data?.error || (data ? "" : text) || `Request failed (${res.status}).`)
  return data
}

const endpointUrl = id => `/api/management/endpoints/${id}`

export const setRestricted = (endpointId, restrictToApiRules) => send(endpointUrl(endpointId), "PUT", { restrictToApiRules })
/** An empty string clears the list; null would mean "leave unchanged". */
export const setStrippedHeaders = (endpointId, strippedRequestHeaders) => send(endpointUrl(endpointId), "PUT", { strippedRequestHeaders })
export const createRule = (endpointId, { method, path }) => send(`${endpointUrl(endpointId)}/api-rules`, "POST", { method, path })
export const updateRule = (endpointId, ruleId, changes) => send(`${endpointUrl(endpointId)}/api-rules/${ruleId}`, "PUT", changes)
export const deleteRule = (endpointId, ruleId) => send(`${endpointUrl(endpointId)}/api-rules/${ruleId}`, "DELETE")
