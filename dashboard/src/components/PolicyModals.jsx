import { useState } from "react"
import Modal from "./ui/Modal"
import { Button } from "./ui/Button"
import { Field, Input, Textarea } from "./ui/Field"
import { Notice } from "./ui/Notice"
import { useToast } from "../hooks/useToast"
import useSave from "../hooks/useSave"
import { ipRangesPayload, rateLimitPayload, splitRanges, validateRanges, validateRateLimit } from "../lib/policyPayload"

/** Allow IPs / Block IPs of a group or an endpoint. `onSave` gets "" when the list is cleared. */
export function IpRangesModal({ kind, name, description, label, value, onSave, onClose }) {
  const title = `${kind} IPs`
  const { toast } = useToast()
  const [text, setText] = useState(() => splitRanges(value).join("\n"))
  const [invalid, setInvalid] = useState("")
  const { save, busy, error } = useSave()

  const submit = async () => {
    const problem = validateRanges(text)
    setInvalid(problem)
    if (problem) return
    const payload = ipRangesPayload(text)
    if (!(await save(() => onSave(payload))).ok) return
    toast({ title: payload ? `Đã lưu ${title} của ${name}` : `Đã bỏ ${title} của ${name}`, variant: "success" })
    onClose()
  }

  return (
    <Modal title={`${title}: ${name}`} onClose={onClose} onSubmit={submit} busy={busy} footer={<>
      <Button variant="outline" onClick={() => { if (!busy) onClose() }}>Hủy</Button>
      <Button type="submit" busy={busy}>Lưu {title}</Button>
    </>}>
      <p className="text-muted-foreground">{description}</p>
      <Field label={label} hint={kind === "Allow" ? "Để trống để bỏ giới hạn." : "Để trống để không chặn IP nào."} error={invalid}>
        {field => <Textarea {...field} data-autofocus rows={5} className="font-mono text-label" spellCheck={false} placeholder="192.0.2.0/24" value={text} onChange={event => { setText(event.target.value); setInvalid("") }} />}
      </Field>
      {error && <Notice tone="danger" role="alert">{error}</Notice>}
    </Modal>
  )
}

export function RateLimitModal({ name, value, onSave, onClose }) {
  const { toast } = useToast()
  const [text, setText] = useState(value ? String(value) : "")
  const [invalid, setInvalid] = useState("")
  const { save, busy, error } = useSave()

  const submit = async () => {
    const problem = validateRateLimit(text)
    setInvalid(problem)
    if (problem) return
    const payload = rateLimitPayload(text)
    if (!(await save(() => onSave(payload))).ok) return
    toast({ title: payload ? `Đã lưu Rate limit của ${name}` : `Đã bỏ Rate limit của ${name}`, variant: "success" })
    onClose()
  }

  return (
    <Modal title={`Rate limit: ${name}`} onClose={onClose} onSubmit={submit} busy={busy} width={480} footer={<>
      <Button variant="outline" onClick={() => { if (!busy) onClose() }}>Hủy</Button>
      <Button type="submit" busy={busy}>Lưu Rate limit</Button>
    </>}>
      <Field label="Số lượt mỗi phút cho mỗi IP" hint="Để trống để bỏ giới hạn. Áp dụng cùng quy tắc IP của group." error={invalid}>
        {field => <Input {...field} data-autofocus inputMode="numeric" autoComplete="off" placeholder="Ví dụ: 60" value={text} onChange={event => { setText(event.target.value); setInvalid("") }} />}
      </Field>
      {error && <Notice tone="danger" role="alert">{error}</Notice>}
    </Modal>
  )
}
