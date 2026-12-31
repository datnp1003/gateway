import { AlignLeft, Folder, LayoutDashboard, Server, Split } from "lucide-react"
import { cn } from "../lib/utils"
import { t } from "../lib/i18n.js"

// Tab key → icon, sidebar label, short label for the bottom menu on small screens.
const items = {
  Overview: [LayoutDashboard, t("Overview", "Tổng quan")],
  Groups: [Folder, "Groups"],
  "API Routes": [Server, "Endpoints"],
  Routes: [Split, t("Live routes", "Routes đang chạy"), "Routes"],
  Logs: [AlignLeft, "Logs"],
}

export function BrandMark({ className }) {
  return <span className={cn("grid size-10 shrink-0 place-items-center rounded-control bg-primary text-white", className)}><Split size={22} aria-hidden="true" /></span>
}

/** One menu: a sidebar on wide screens, a fixed bottom bar on small ones. */
export default function Sidebar({ active, onSelect }) {
  return (
    <aside className="fixed z-20 border-border bg-card max-lg:inset-x-0 max-lg:bottom-0 max-lg:border-t max-lg:pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:left-0 lg:w-62 lg:border-r">
      <a href="#main-content" className="skip-link">{t("Skip to main content", "Đến nội dung chính")}</a>
      <div className="flex h-16 items-center gap-3 border-b px-6 max-lg:hidden">
        <BrandMark /><span className="text-heading font-semibold">Gateway</span>
      </div>
      <nav aria-label={t("Main menu", "Menu chính")} className="flex max-lg:gap-1 max-lg:p-1 lg:flex-col lg:gap-1 lg:p-3">
        {Object.entries(items).map(([key, [Icon, label, short]]) => (
          <button key={key} type="button" aria-current={active === key ? "page" : undefined} onClick={() => onSelect(key)}
            className={cn(
              "flex items-center rounded-control font-semibold transition-colors",
              "max-lg:min-h-14 max-lg:min-w-0 max-lg:flex-1 max-lg:flex-col max-lg:justify-center max-lg:gap-1 max-lg:text-note lg:min-h-10 lg:gap-3 lg:px-3 lg:text-label",
              active === key ? "bg-selected text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>
            <Icon size={20} aria-hidden="true" className="shrink-0" />
            {short ? <><span className="max-lg:hidden">{label}</span><span className="lg:hidden">{short}</span></> : <span>{label}</span>}
          </button>
        ))}
      </nav>
    </aside>
  )
}
