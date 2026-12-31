import * as ToastPrimitives from "@radix-ui/react-toast"
import { CircleAlert, CircleCheck } from "lucide-react"
import { useToast } from "../../hooks/useToast"
import { t } from "../../lib/i18n.js"

/** Radix announces each toast through its own aria-live region. */
export function Toaster() {
  const { toasts } = useToast()
  return (
    <ToastPrimitives.Provider swipeDirection="right" duration={4000} label={t("Notifications", "Thông báo")}>
      {toasts.map(({ id, title, description, variant, ...props }) => {
        const failed = variant === "destructive"
        const Icon = failed ? CircleAlert : CircleCheck
        return (
          <ToastPrimitives.Root key={id} type={failed ? "foreground" : "background"} {...props}
            className="pointer-events-auto flex items-start gap-3 rounded-card border bg-card p-4 shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[swipe=move]:translate-x-(--radix-toast-swipe-move-x) data-[swipe=end]:translate-x-full">
            <Icon size={20} aria-hidden="true" className={failed ? "shrink-0 text-danger" : "shrink-0 text-success"} />
            <div className="grid min-w-0 flex-1 gap-0.5 [overflow-wrap:anywhere]">
              <ToastPrimitives.Title className="text-body font-medium">{title}</ToastPrimitives.Title>
              {description && <ToastPrimitives.Description className="text-label text-muted-foreground">{description}</ToastPrimitives.Description>}
            </div>
            <ToastPrimitives.Close className="relative shrink-0 rounded-md px-1 text-label font-medium text-primary after:absolute after:-inset-3">{t("Close", "Đóng")}</ToastPrimitives.Close>
          </ToastPrimitives.Root>
        )
      })}
      <ToastPrimitives.Viewport label={t("Notifications ({hotkey})", "Thông báo ({hotkey})")} className="pointer-events-none fixed right-0 bottom-0 z-50 grid w-full max-w-[420px] gap-2 p-6 outline-none max-lg:bottom-[calc(72px+env(safe-area-inset-bottom))] max-lg:max-w-none max-lg:p-4" />
    </ToastPrimitives.Provider>
  )
}
