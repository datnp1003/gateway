import { useState } from "react"
import { Ban, Trash2 } from "lucide-react"
import Modal, { ConfirmModal } from "./ui/Modal"
import { Button } from "./ui/Button"
import { Field, Input } from "./ui/Field"
import { Notice } from "./ui/Notice"
import { useToast } from "../hooks/useToast"
import useSave from "../hooks/useSave"
import { send } from "../lib/api"

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function GroupModal({ initial, onClose, onSaved }) {
  const { toast } = useToast()
  const [form, setForm] = useState({ name: initial?.name ?? "", path: initial?.path ?? "", description: initial?.description ?? "" })
  const [errors, setErrors] = useState({})
  const { save, busy, error } = useSave()
  const bind = key => ({ value: form[key], onChange: event => { setForm(old => ({ ...old, [key]: event.target.value })); setErrors(old => ({ ...old, [key]: "" })) } })
  const path = form.path.trim()

  const submit = async () => {
    const problems = {}
    if (!form.name.trim()) problems.name = "Nhập tên hiển thị."
    // An unchanged older path stays valid even if it predates this rule.
    if (path !== initial?.path && !SLUG.test(path)) problems.path = "Chỉ dùng chữ thường, số và dấu gạch ngang, ví dụ thanh-toan."
    setErrors(problems)
    if (Object.keys(problems).length) return
    // An empty description is sent as "", which clears it; null would keep the old text.
    const body = { name: form.name.trim(), path, description: form.description.trim() }
    const result = await save(() => initial
      ? send(`/api/management/groups/${initial.id}`, "PUT", body)
      : send("/api/management/groups", "POST", body))
    if (!result.ok) return
    toast({ title: initial ? `Đã lưu group ${body.name}` : `Đã thêm group ${body.name}`, variant: "success" })
    onSaved()
  }

  return (
    <Modal title={initial ? "Sửa group" : "Thêm group"} onClose={onClose} onSubmit={submit} busy={busy} footer={<>
      <Button variant="outline" onClick={() => { if (!busy) onClose() }}>Hủy</Button>
      <Button type="submit" busy={busy}>{initial ? "Lưu thay đổi" : "Thêm group"}</Button>
    </>}>
      <Field label="Tên hiển thị" required error={errors.name}>
        {field => <Input {...field} {...bind("name")} data-autofocus maxLength={200} autoComplete="off" placeholder="Ví dụ: Dịch vụ AI" />}
      </Field>
      <Field label="Đường dẫn của group" required error={errors.path} hint="Chữ thường, số và dấu gạch ngang, không có dấu /.">
        {field => <Input {...field} {...bind("path")} className="font-mono text-label" maxLength={200} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="ai" />}
      </Field>
      <Notice icon={false}>
        <p className="text-note text-muted-foreground">URL công khai</p>
        <p className="font-mono text-label [overflow-wrap:anywhere]">{window.location.origin}/{path || "duong-dan"}/…</p>
      </Notice>
      {initial && <Notice tone="warning">Đổi đường dẫn sẽ đổi URL của mọi endpoint trong group này.</Notice>}
      <Field label="Mô tả" error={errors.description}>
        {field => <Input {...field} {...bind("description")} autoComplete="off" placeholder="Không bắt buộc" />}
      </Field>
      {error && <Notice tone="danger" role="alert">{error}</Notice>}
    </Modal>
  )
}

export function DisableGroupModal({ group, count, onConfirm, onClose }) {
  const { save, busy, error } = useSave()
  return (
    <ConfirmModal title={`Tắt group ${group.name}?`} icon={Ban} tone="warning" confirmLabel="Tắt group" busyLabel="Đang tắt…" busy={busy} error={error} onConfirm={() => save(onConfirm)} onClose={onClose}>
      <p>{count} endpoint bên trong sẽ ngừng nhận lượt gọi ngay. Bạn có thể bật lại bất cứ lúc nào.</p>
    </ConfirmModal>
  )
}

export function DeleteGroupModal({ group, count, onClose, onDeleted }) {
  const { toast } = useToast()
  const { save, busy, error } = useSave()
  const confirm = async () => {
    if (!(await save(() => send(`/api/management/groups/${group.id}`, "DELETE"))).ok) return
    toast({ title: `Đã xóa group ${group.name}`, variant: "success" })
    onDeleted()
  }
  return (
    <ConfirmModal title={`Xóa group ${group.name}?`} icon={Trash2} tone="danger" confirmLabel="Xóa group" confirmVariant="danger" busyLabel="Đang xóa…" busy={busy} error={error} onConfirm={confirm} onClose={onClose}>
      <p>Group này có {count} endpoint. Xóa rồi không khôi phục được.</p>
    </ConfirmModal>
  )
}
