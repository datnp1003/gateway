import { useEffect, useId, useRef } from "react"
import { X } from "lucide-react"
import { Button } from "./Button"
import { Notice } from "./Notice"
import { cn } from "../../lib/utils"
import { t } from "../../lib/i18n.js"

const TILE = {
  warning: "bg-warning-bg text-warning",
  success: "bg-success-bg text-success",
  danger: "bg-danger-bg text-danger",
}

/**
 * Native <dialog>: the browser provides the top layer, focus containment and Esc.
 * Focus starts on the element marked data-autofocus and returns to the opener.
 * With `onSubmit` the popup is a form, so Enter saves.
 */
export default function Modal({ title, onClose, onSubmit, busy = false, width = 560, icon: Icon, tone, footer, children }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const opener = document.activeElement
    const dialog = ref.current
    dialog.showModal()
    dialog.querySelector("[data-autofocus]")?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { dialog.close(); document.body.style.overflow = overflow; opener?.focus?.() }
  }, [])

  // After a rejected submit, put the person on the first field that needs fixing.
  const submit = event => {
    event.preventDefault()
    if (busy) return
    onSubmit()
    requestAnimationFrame(() => ref.current?.querySelector('[aria-invalid="true"]')?.focus())
  }
  const close = () => { if (!busy) onClose() }
  const Body = onSubmit ? "form" : "div"
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); close() }} className="popup" style={{ maxWidth: width }}>
      <Body className="flex min-h-0 flex-1 flex-col" {...(onSubmit && { noValidate: true, onSubmit: submit })}>
        <div className="flex items-center justify-between gap-4 border-b px-6 py-4 max-lg:px-4">
          <div className="flex min-w-0 items-center gap-3">
            {Icon && <span className={cn("grid size-10 shrink-0 place-items-center rounded-control", TILE[tone])}><Icon size={20} aria-hidden="true" /></span>}
            <h2 id={titleId} className="min-w-0 text-heading font-semibold [overflow-wrap:anywhere]">{title}</h2>
          </div>
          <button type="button" onClick={close} className="-mr-2 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-control px-2 text-label font-medium text-muted-foreground hover:bg-secondary max-lg:min-h-11">
            <X size={16} aria-hidden="true" />{t("Close", "Đóng")}
          </button>
        </div>
        <div className="grid min-h-0 content-start gap-4 overflow-y-auto px-6 py-5 max-lg:px-4">{children}</div>
        <div className="flex flex-col-reverse gap-2 border-t px-6 py-4 max-lg:px-4 max-lg:[&>button]:min-h-12 lg:flex-row lg:justify-end lg:gap-3">{footer}</div>
      </Body>
    </dialog>
  )
}

/** A yes/no step. Focus starts on "Hủy" so Enter never confirms by accident. */
export function ConfirmModal({ title, icon, tone, confirmLabel, confirmIcon, confirmVariant = "primary", busyLabel, busy, error, onConfirm, onClose, children }) {
  return (
    <Modal title={title} icon={icon} tone={tone} onClose={onClose} busy={busy} width={480} footer={<>
      <Button variant="outline" onClick={() => { if (!busy) onClose() }} data-autofocus>{t("Cancel", "Hủy")}</Button>
      <Button variant={confirmVariant} icon={confirmIcon} busy={busy} busyLabel={busyLabel} onClick={onConfirm}>{confirmLabel}</Button>
    </>}>
      {children}
      {error && <Notice tone="danger" role="alert">{error}</Notice>}
    </Modal>
  )
}
