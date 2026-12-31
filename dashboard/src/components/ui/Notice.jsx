import { CircleAlert, Info, TriangleAlert } from "lucide-react"
import { cn } from "../../lib/utils"

const TONES = {
  info: ["bg-selected text-foreground border-primary/20", "text-primary", Info],
  warning: ["bg-warning-bg text-foreground border-warning-border", "text-warning", TriangleAlert],
  danger: ["bg-danger-bg text-danger border-danger-border", "text-danger", CircleAlert],
}

export function Notice({ tone = "info", icon = true, role, className, action, children }) {
  const [box, iconColor, Icon] = TONES[tone]
  return (
    <div role={role} className={cn("flex items-start gap-2.5 rounded-control border px-4 py-3 text-body", box, className)}>
      {icon && <Icon size={18} aria-hidden="true" className={cn("mt-px shrink-0", iconColor)} />}
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  )
}
