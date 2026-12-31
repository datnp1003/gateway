import { locale } from "./i18n.js"

export const EMPTY = "—"

export const formatNumber = (value, digits = 0) =>
  value == null ? EMPTY : Number(value).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** Calls per minute are averages over an hour, so quiet groups sit below 1. */
export const formatRate = value => value == null ? EMPTY : Number(value).toLocaleString(locale, { maximumFractionDigits: value < 10 ? 2 : 1 })

export const formatPercent = value => value == null ? EMPTY : `${formatNumber(value, 2)}%`

/** Averages on the overview are read in seconds, single calls in the log in ms. */
export const formatSeconds = ms => ms == null ? EMPTY : `${formatNumber(ms / 1000, 3)} s`
export const formatMs = ms => ms == null ? EMPTY : `${formatNumber(ms, 1)} ms`

const pad = value => String(value).padStart(2, "0")
/** 30/12/2026 14:32:08, in the browser's time zone. */
export function formatDateTime(value) {
  const date = new Date(value)
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
