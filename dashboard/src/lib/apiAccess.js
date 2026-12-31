import { send } from "./api.js"

export const API_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]
const REQUIRED_HEADERS = ["host", "content-length", "transfer-encoding", "connection", "upgrade", "content-type"]
const TRACE_HEADERS = ["traceparent", "tracestate", "baggage"]

// ── Display ───────────────────────────────────────────────────────────────────

/** State of an endpoint as text, so it never depends on colour alone. */
export function accessSummary(endpoint) {
  const rules = endpoint.apiRules ?? []
  const total = rules.length
  const open = rules.filter(rule => rule.isEnabled).length
  if (!endpoint.restrictToApiRules) return { state: "open", open, total, label: "Đang mở tất cả API" }
  if (open === 0) return { state: "blocked", open, total, label: total ? `Đang khóa: chưa mở API nào trong ${total} API` : "Đang khóa: chưa mở API nào" }
  return { state: "locked", open, total, label: `Đang khóa: chỉ mở ${open} trong ${total} API` }
}

// ── Validation (the API validates again; these give an answer while typing) ───

/** Returns an error message, or "" when the method is accepted. */
export function validateMethod(method) {
  return API_METHODS.includes(method) ? "" : `Method phải là một trong: ${API_METHODS.join(", ")}.`
}

/** Returns an error message, or "" when the path is accepted. */
export function validatePath(path) {
  if (!path) return "Nhập đường dẫn."
  if (!path.startsWith("/")) return "Đường dẫn phải bắt đầu bằng /."
  if (path.length > 500) return "Đường dẫn dài tối đa 500 ký tự."
  const bad = path.match(/[^A-Za-z0-9._~!$&'()+,;=:@/-]/u)
  if (bad) return `Đường dẫn không được có ${/\s/.test(bad[0]) ? "khoảng trắng" : `ký tự ${bad[0]}`}. Không dùng được ký tự đại diện, query string hay ký tự mã hóa.`
  if (path.includes("//")) return "Đường dẫn không được có //."
  if (path.split("/").some(part => part === "." || part === "..")) return "Đường dẫn không được có đoạn . hoặc .. ."
  return ""
}

export const splitHeaders = value => (value ?? "").split(/[,\r\n]+/).map(part => part.trim()).filter(Boolean)

/** Accepts names separated by commas or new lines. Returns an error message, or "". */
export function validateHeaderNames(value) {
  if (value.length > 4000) return "Danh sách header dài quá 4.000 ký tự."
  for (const name of splitHeaders(value)) {
    if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) return `“${name}” không phải là tên header hợp lệ.`
    if (REQUIRED_HEADERS.includes(name.toLowerCase())) return `Không xóa được header ${name}: yêu cầu cần header này để chạy.`
    if (TRACE_HEADERS.includes(name.toLowerCase())) return `Không xóa được header ${name}: Gateway tự gửi header này để theo dõi lượt gọi.`
  }
  return ""
}

// ── API calls: each one sends only the fields being changed ───────────────────

const endpointUrl = id => `/api/management/endpoints/${id}`

export const setRestricted = (endpointId, restrictToApiRules) => send(endpointUrl(endpointId), "PUT", { restrictToApiRules })
/** An empty string clears the list; null would mean "leave unchanged". */
export const setStrippedHeaders = (endpointId, strippedRequestHeaders) => send(endpointUrl(endpointId), "PUT", { strippedRequestHeaders })
export const createRule = (endpointId, { method, path, isEnabled = true }) => send(`${endpointUrl(endpointId)}/api-rules`, "POST", { method, path, isEnabled })
export const updateRule = (endpointId, ruleId, changes) => send(`${endpointUrl(endpointId)}/api-rules/${ruleId}`, "PUT", changes)
export const deleteRule = (endpointId, ruleId) => send(`${endpointUrl(endpointId)}/api-rules/${ruleId}`, "DELETE")
