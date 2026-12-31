import { LoaderCircle } from "lucide-react"
import { cn } from "../../lib/utils"
import { t } from "../../lib/i18n.js"

const VARIANTS = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover",
  danger: "bg-destructive text-white hover:bg-destructive-hover",
  outline: "border border-field bg-card text-foreground hover:bg-secondary",
  ghost: "text-foreground hover:bg-secondary",
  // "Delete" next to "Edit": red words, neutral border, so red fill stays for the final step.
  outlineDanger: "border border-field bg-card text-danger hover:bg-danger-bg",
}

const SIZES = {
  md: "min-h-10 px-4 py-2 text-body",
  sm: "min-h-9 px-3 py-1.5 text-label",
  xs: "min-h-8 px-3 py-1 text-note",
}

/**
 * While `busy` the button keeps keyboard focus (aria-disabled instead of disabled,
 * which would drop focus to the page) but ignores clicks and submits.
 */
export function Button({ variant = "primary", size = "md", busy = false, busyLabel = t("Saving…", "Đang lưu…"), icon: Icon, className, type = "button", onClick, children, ...props }) {
  return (
    <button
      type={type}
      aria-disabled={busy || undefined}
      onClick={event => { if (busy) event.preventDefault(); else onClick?.(event) }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-medium max-lg:min-h-11 transition-colors disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-progress aria-disabled:opacity-70",
        SIZES[size], VARIANTS[variant], className)}
      {...props}
    >
      {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : Icon && <Icon size={16} aria-hidden="true" className="shrink-0" />}
      {busy ? busyLabel : children}
    </button>
  )
}
