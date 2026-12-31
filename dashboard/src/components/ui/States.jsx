import { CloudAlert } from "lucide-react"
import { Button } from "./Button"
import { Notice } from "./Notice"
import { cn } from "../../lib/utils"
import { t } from "../../lib/i18n.js"

export function Card({ as: Tag = "section", className, ...props }) {
  return <Tag className={cn("min-w-0 rounded-card border bg-card", className)} {...props} />
}

export function Loading({ label, rows = 3 }) {
  return (
    <div role="status" className="grid gap-4">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden="true" className="grid gap-3 rounded-card border bg-card p-6 max-lg:p-4">
          <div className="h-5 w-2/5 animate-pulse rounded-md bg-secondary" />
          <div className="h-4 w-4/5 animate-pulse rounded-md bg-secondary" />
          <div className="h-4 w-3/5 animate-pulse rounded-md bg-secondary" />
        </div>
      ))}
      <p className="text-center text-label text-muted-foreground">{label}</p>
    </div>
  )
}

export function Empty({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn("grid justify-items-center gap-2 rounded-card border border-dashed border-field bg-card px-6 py-12 text-center", className)}>
      {Icon && <span className="mb-2 grid size-12 place-items-center rounded-card bg-secondary text-muted-foreground"><Icon size={24} aria-hidden="true" /></span>}
      <p className="text-heading font-semibold">{title}</p>
      {description && <p className="max-w-md text-body text-muted-foreground">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/** Nothing has loaded yet: there is no old content to keep on screen. */
export function LoadError({ title, onRetry }) {
  return (
    <div role="alert" className="grid justify-items-center gap-2 rounded-card border bg-card px-6 py-12 text-center">
      <span className="mb-2 grid size-12 place-items-center rounded-card bg-danger-bg text-danger"><CloudAlert size={24} aria-hidden="true" /></span>
      <p className="text-heading font-semibold">{title}</p>
      <p className="text-body text-muted-foreground">{t("Check your connection and try again.", "Kiểm tra kết nối rồi thử lại.")}</p>
      <Button variant="outline" className="mt-3" onClick={onRetry}>{t("Try again", "Thử lại")}</Button>
    </div>
  )
}

/** A refresh failed but earlier data is still shown below. */
export function StaleNotice({ onRetry }) {
  return (
    <Notice tone="danger" role="alert" className="items-center max-lg:flex-wrap" action={<Button size="sm" variant="outline" onClick={onRetry}>{t("Try again", "Thử lại")}</Button>}>
      {t("Could not load new data. The content below may be out of date.", "Không tải được dữ liệu mới. Nội dung bên dưới có thể đã cũ.")}
    </Notice>
  )
}
