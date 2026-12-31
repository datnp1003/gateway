import { BrandMark } from "./Sidebar"
import { Button } from "./ui/Button"

/** `shortTitle` replaces a long title on small screens. */
export default function Header({ title, shortTitle, user, onLogout }) {
  const displayName = user?.name || user?.email
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-4 border-b bg-card px-8 max-lg:h-14 max-lg:px-4">
      <div className="flex min-w-0 items-center gap-3">
        <BrandMark className="size-8 lg:hidden" />
        <h1 id="page-title" tabIndex={-1} className="min-w-0 truncate text-title font-semibold">
          {shortTitle ? <><span className="max-lg:hidden">{title}</span><span className="lg:hidden">{shortTitle}</span></> : title}
        </h1>
      </div>
      {user && (
        <div className="flex shrink-0 items-center gap-4">
          <span title={user.email} className="max-w-60 truncate text-label font-semibold text-muted-foreground max-lg:hidden">{displayName}</span>
          <Button id="btn-header-logout" variant="outline" onClick={onLogout} className="text-label font-semibold max-lg:-mr-2 max-lg:border-0 max-lg:px-2 max-lg:text-muted-foreground">Đăng xuất</Button>
        </div>
      )}
    </header>
  )
}
