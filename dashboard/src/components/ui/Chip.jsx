import { Lock, LockOpen } from "lucide-react"
import { cn } from "../../lib/utils"

const TONES = {
  neutral: "bg-secondary text-muted-foreground",
  info: "bg-selected text-primary",
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
}

export function Chip({ tone = "neutral", icon: Icon, className, children }) {
  return (
    <span className={cn("inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-note font-medium", TONES[tone], className)}>
      {Icon && <Icon size={14} aria-hidden="true" className="shrink-0" />}{children}
    </span>
  )
}

export function MethodBadge({ method, className }) {
  return <span className={cn("inline-flex min-w-12 shrink-0 justify-center rounded-md bg-secondary px-2 py-0.5 font-mono text-note font-medium text-foreground", className)}>{method}</span>
}

/** Lock state of an endpoint: always an icon and words, never colour alone. */
export function AccessChip({ summary, className }) {
  const open = summary.state === "open"
  const Icon = open ? LockOpen : Lock
  return (
    <span className={cn("inline-flex min-h-8 items-center gap-2 rounded-control px-3 py-1 text-label font-semibold", open ? TONES.success : TONES.warning, className)}>
      <Icon size={18} aria-hidden="true" className="shrink-0" />{summary.label}
    </span>
  )
}
