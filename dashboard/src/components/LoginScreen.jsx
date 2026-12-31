import { useState } from "react"
import { Clock, LoaderCircle, LogIn, ShieldX } from "lucide-react"
import { BrandMark } from "./Sidebar"
import { Button } from "./ui/Button"
import { Notice } from "./ui/Notice"
import { cn } from "../lib/utils"

function LoginCard({ children }) {
  return (
    <main id="main-content" className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-[420px] rounded-card border bg-card p-8 max-lg:p-6">
        <div className="flex items-center justify-center gap-3"><BrandMark /><span className="text-title font-semibold">Gateway</span></div>
        <div className="mt-8 grid gap-6">{children}</div>
      </div>
    </main>
  )
}

/** Shown while the one-time code from Google is exchanged. */
export function SigningIn() {
  return (
    <LoginCard>
      <p role="status" className="flex items-center justify-center gap-3 py-4 text-body text-muted-foreground">
        <LoaderCircle size={20} aria-hidden="true" className="animate-spin text-primary" />Đang đăng nhập…
      </p>
    </LoginCard>
  )
}

function Message({ icon: Icon, tone, title, children }) {
  return (
    <div className="grid justify-items-center gap-2 text-center">
      {Icon && <span className={cn("mb-2 grid size-12 place-items-center rounded-card", tone)}><Icon size={24} aria-hidden="true" /></span>}
      <h1 className="text-title font-semibold">{title}</h1>
      <p className="text-body text-muted-foreground">{children}</p>
    </div>
  )
}

export default function LoginScreen({ accessDenied, sessionExpired, loginError, onLogin, onSignOut }) {
  const [pending, setPending] = useState("")

  const run = (name, action) => async () => {
    setPending(name)
    try { await action?.() } finally { setPending("") }
  }
  const googleButton = (label, icon) => (
    <Button className="w-full" icon={icon} busy={pending === "login"} busyLabel="Đang chuyển sang Google…" onClick={run("login", onLogin)}>{label}</Button>
  )
  const error = loginError && !pending && <Notice tone="danger" role="alert">{loginError}</Notice>

  if (accessDenied) {
    return (
      <LoginCard>
        <Message icon={ShieldX} tone="bg-danger-bg text-danger" title="Tài khoản chưa được cấp quyền">
          Tài khoản Google này không có trong danh sách được vào. Hãy liên hệ người quản trị hoặc dùng tài khoản khác.
        </Message>
        {error}
        <div className="grid gap-3">
          {googleButton("Dùng tài khoản khác")}
          <Button variant="outline" className="w-full" busy={pending === "logout"} busyLabel="Đang đăng xuất…" onClick={run("logout", onSignOut)}>Đăng xuất</Button>
        </div>
      </LoginCard>
    )
  }

  if (sessionExpired) {
    return (
      <LoginCard>
        <Message icon={Clock} tone="bg-warning-bg text-warning" title="Phiên đăng nhập đã hết hạn">Đăng nhập lại để tiếp tục.</Message>
        {error}
        {googleButton("Đăng nhập lại", LogIn)}
      </LoginCard>
    )
  }

  return (
    <LoginCard>
      <Message title="Đăng nhập trang quản trị">Trang này chỉ dành cho người quản trị. Các API đi qua Gateway không bị ảnh hưởng.</Message>
      {error}
      <div className="grid gap-3">
        {googleButton("Đăng nhập bằng Google", LogIn)}
        <p className="text-center text-note text-muted-foreground">Chỉ tài khoản Google đã được cấp quyền mới vào được.</p>
      </div>
    </LoginCard>
  )
}
