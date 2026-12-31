import { useSyncExternalStore } from "react"

/** True from `minWidth` up. Tables render as tables when wide and as cards when narrow. */
export default function useWide(minWidth = 1024) {
  const query = `(min-width: ${minWidth}px)`
  return useSyncExternalStore(
    onChange => {
      const media = window.matchMedia(query)
      media.addEventListener("change", onChange)
      return () => media.removeEventListener("change", onChange)
    },
    () => window.matchMedia(query).matches,
    () => true,
  )
}
