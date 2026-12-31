import { t } from "./i18n.js"

// The management PUT reads null as "keep the old value". Clearing a field therefore
// needs an explicit empty value: "" for lists, 0 for the rate limit.

/** Value to send for an IP list typed in a textarea. An empty box clears the list. */
export function ipRangesPayload(text) {
  return splitRanges(text).join(",")
}

/** Value to send for a rate limit typed in an input. An empty box removes the limit. */
export function rateLimitPayload(text) {
  return text.trim() === "" ? 0 : Number(text)
}

export function validateRateLimit(text) {
  const value = text.trim()
  if (value === "") return ""
  if (!/^\d+$/.test(value)) return t("Enter a number of 0 or more, or leave empty.", "Nhập số từ 0 trở lên, hoặc để trống.")
  return Number(value) > 1_000_000 ? t("Enter a number up to 1,000,000, or leave empty.", "Nhập số không quá 1.000.000, hoặc để trống.") : ""
}

export function splitRanges(text) {
  return (text ?? "").split(/[,\r\n]+/).map(part => part.trim()).filter(Boolean)
}

function isIp(value) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) return value.split(".").every(part => Number(part) <= 255)
  if (!value.includes(":") || !/^[0-9a-f:.]+$/i.test(value)) return false
  try { new URL(`http://[${value}]/`); return true } catch { return false }
}

/** The gateway skips entries it cannot read, so a typo would silently block nobody. */
export function validateRanges(text) {
  for (const range of splitRanges(text)) {
    const [ip, bits, extra] = range.split("/")
    const max = ip.includes(":") ? 128 : 32
    if (extra !== undefined || !isIp(ip) || (bits !== undefined && (!/^\d{1,3}$/.test(bits) || Number(bits) > max)))
      return t(`“${range}” is not a valid IP or IP range. Example: 192.0.2.0/24.`, `“${range}” không phải là IP hoặc dải IP hợp lệ, ví dụ 192.0.2.0/24.`)
  }
  return ""
}
