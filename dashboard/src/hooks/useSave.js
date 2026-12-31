import { useCallback, useRef, useState } from "react"
import { SAVE_FAILED } from "../lib/api"

/** Runs one write at a time and keeps its error, so the caller can show it next to the data. */
export default function useSave() {
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const save = useCallback(async task => {
    if (running.current) return { ok: false, error: "" }
    running.current = true
    setBusy(true); setError("")
    try {
      await task()
      return { ok: true, error: "" }
    } catch (ex) {
      const message = ex.message || SAVE_FAILED
      setError(message)
      return { ok: false, error: message, status: ex.status }
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [])

  return { save, busy, error, clearError: useCallback(() => setError(""), []) }
}
