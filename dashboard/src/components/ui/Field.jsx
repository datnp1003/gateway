import { useId } from "react"
import { CircleAlert } from "lucide-react"
import { cn } from "../../lib/utils"

const control = "w-full min-w-0 rounded-control border border-field bg-card px-3 text-body placeholder:text-muted-foreground disabled:bg-secondary disabled:text-muted-foreground aria-invalid:border-danger"

export function Input({ className, ...props }) {
  return <input className={cn(control, "h-10 max-lg:h-11", className)} {...props} />
}

export function Select({ className, children, ...props }) {
  return <select className={cn(control, "h-10 max-lg:h-11", className)} {...props}>{children}</select>
}

export function Textarea({ className, ...props }) {
  return <textarea className={cn(control, "min-h-28 py-2 leading-6", className)} {...props} />
}

export function FieldError({ id, children }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-label text-danger">
      <CircleAlert size={16} aria-hidden="true" className="mt-px shrink-0" /><span>{children}</span>
    </p>
  )
}

/**
 * Label, control, hint and error wired together. `children` receives the props
 * the control needs, so every input is announced with its hint and its error.
 */
export function Field({ label, required, hint, error, className, children }) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-label font-medium">
        {label}{required && <span className="text-danger" aria-hidden="true"> *</span>}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined, "aria-required": required || undefined })}
      {hint && <p id={`${id}-hint`} className="text-note text-muted-foreground">{hint}</p>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  )
}
