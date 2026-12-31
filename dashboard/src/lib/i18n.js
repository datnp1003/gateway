// Two languages, chosen before the app starts: switching saves the choice and reloads,
// so labels kept in module-level constants never go stale.
const KEY = "gateway.language"
const VIEW_KEY = "gateway.view"

function stored() {
  try { return localStorage.getItem(KEY) } catch { return null }
}

export const language = stored() === "vi" ? "vi" : "en"
/** en-GB keeps the day before the month, as in Vietnamese. */
export const locale = language === "vi" ? "vi-VN" : "en-GB"

export const t = (en, vi) => language === "vi" ? vi : en

/** `view` is handed back by `takeView` after the reload, so the reader stays on the same page. */
export function switchLanguage(view) {
  try {
    localStorage.setItem(KEY, language === "vi" ? "en" : "vi")
    if (view) sessionStorage.setItem(VIEW_KEY, JSON.stringify(view))
  } catch { /* storage blocked: the page keeps its current language */ }
  window.location.reload()
}

export function takeView() {
  try { return JSON.parse(sessionStorage.getItem(VIEW_KEY)) ?? {} } catch { return {} }
}
export function clearView() {
  try { sessionStorage.removeItem(VIEW_KEY) } catch { /* nothing stored */ }
}
