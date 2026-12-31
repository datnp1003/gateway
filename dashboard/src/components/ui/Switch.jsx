import { LoaderCircle } from "lucide-react"
import { cn } from "../../lib/utils"

/** `label` names the object ("Mở GET /ai/v1/models"); on/off is announced by the role. */
export function Switch({ checked, onChange, label, busy = false, className }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} aria-disabled={busy || undefined}
      onClick={() => { if (!busy) onChange(!checked) }}
      className={cn(
        // The ::after enlarges the touch area to 44px without moving the layout.
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors after:absolute after:-inset-y-2.5 after:inset-x-0",
        checked ? "bg-primary" : "bg-field", busy && "opacity-70", className)}
    >
      <span className={cn("grid size-5 place-items-center rounded-full bg-white transition-transform", checked && "translate-x-5")}>
        {busy && <LoaderCircle size={14} className="animate-spin text-primary" aria-hidden="true" />}
      </span>
    </button>
  )
}
