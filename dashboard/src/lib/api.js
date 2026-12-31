import { clearAuth, getAuthHeader } from "./auth.js"
import { signalSessionExpired } from "./authEvents.js"
import { t } from "./i18n.js"

export const SAVE_FAILED = t("Could not save the change. Try again in a few minutes.", "Không lưu được thay đổi. Thử lại sau ít phút.")
const METHOD_LIST = "GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS"

// The management API answers in English. Anything not listed here falls back to a
// general sentence, so raw JSON or a server message never reaches the screen.
const TRANSLATIONS = [
  [/^A rule with the same method and path already exists/, t("This API is already in the list.", "API này đã có trong danh sách.")],
  [/^The (.+) header cannot be removed: the gateway sends/, name => t(`Cannot remove header ${name}: Gateway sends it to trace calls.`, `Không xóa được header ${name}: Gateway tự gửi header này để theo dõi lượt gọi.`)],
  [/^The (.+) header cannot be removed/, name => t(`Cannot remove header ${name}: requests need it to work.`, `Không xóa được header ${name}: yêu cầu cần header này để chạy.`)],
  [/^'(.*)' is not a valid header name/, name => t(`“${name}” is not a valid header name.`, `“${name}” không phải là tên header hợp lệ.`)],
  [/^strippedRequestHeaders must be at most/, t("The header list is longer than 4,000 characters.", "Danh sách header dài quá 4.000 ký tự.")],
  [/^method (is required|must be one of)/, t(`Method must be one of: ${METHOD_LIST}.`, `Method phải là một trong: ${METHOD_LIST}.`)],
  [/^path must start with/, t("The path must start with /, be at most 500 characters, and contain no special characters, //, . or .. segments.", "Đường dẫn phải bắt đầu bằng /, dài tối đa 500 ký tự và không chứa ký tự đặc biệt, //, . hoặc .. .")],
  [/^path (is required|must be non-empty)/, t("Enter a path of at most 200 characters, without spaces.", "Nhập đường dẫn, tối đa 200 ký tự, không có khoảng trắng.")],
  [/^A group with the same name or path already exists/, t("A group already uses this name or path.", "Đã có group dùng tên hoặc đường dẫn này.")],
  [/^An endpoint with the same path pattern already exists/, t("This group already has an endpoint with this path pattern.", "Group này đã có endpoint dùng mẫu đường dẫn này.")],
  [/^Group .+ does not exist/, t("This group no longer exists. Reload the page and choose another group.", "Group này không còn tồn tại. Tải lại trang rồi chọn group khác.")],
  [/^name /, t("Enter a name of at most 200 characters.", "Nhập tên, tối đa 200 ký tự.")],
  [/^pathPattern /, t("The path pattern must start with / and be at most 500 characters.", "Mẫu đường dẫn phải bắt đầu bằng / và dài tối đa 500 ký tự.")],
  [/^destination /, t("The backend address must start with http:// or https://.", "Địa chỉ backend phải bắt đầu bằng http:// hoặc https://.")],
  [/^removePrefix /, t("The prefix to remove must start with /.", "Tiền tố cần bỏ phải bắt đầu bằng /.")],
  [/^rateLimitPerMinute /, t("Rate limit must be a whole number from 0 to 1,000,000.", "Rate limit phải là số nguyên từ 0 đến 1.000.000.")],
]

/** Turns a failed response into one Vietnamese sentence. */
export function errorMessage(status, serverError = "") {
  for (const [pattern, text] of TRANSLATIONS) {
    const match = serverError.match(pattern)
    if (match) return typeof text === "function" ? text(match[1]) : text
  }
  if (status === 401) return t("Your session has expired.", "Phiên đăng nhập đã hết hạn.")
  if (status === 404) return t("This item no longer exists. It may have just been deleted elsewhere.", "Mục này không còn tồn tại. Có thể nó vừa bị xóa ở nơi khác.")
  return SAVE_FAILED
}

/** Every write goes through here. Throws an Error whose message can be shown as is. */
export async function send(url, method, body) {
  let res
  try {
    res = await fetch(url, {
      method,
      headers: { ...(body && { "Content-Type": "application/json" }), ...getAuthHeader() },
      credentials: "include",
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new Error(SAVE_FAILED)
  }
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { /* a proxy page or plain text */ }
  if (res.ok) return data
  if (res.status === 401) { clearAuth(); signalSessionExpired() }
  const error = new Error(errorMessage(res.status, typeof data?.error === "string" ? data.error : ""))
  error.status = res.status
  throw error
}
