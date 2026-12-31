import { useState } from "react"
import { Trash2 } from "lucide-react"
import Modal, { ConfirmModal } from "./ui/Modal"
import { Button } from "./ui/Button"
import { Field, Input, Select } from "./ui/Field"
import { Notice } from "./ui/Notice"
import { useToast } from "../hooks/useToast"
import useSave from "../hooks/useSave"
import { send } from "../lib/api"
import { buildFullPayload } from "../lib/endpointPayload"
import { groupPrefix } from "../lib/groupPath"
import { routePreview } from "../lib/routePreview"

function validate(form) {
  const errors = {}
  if (!form.groupId) errors.groupId = "Chọn group."
  if (!form.name.trim()) errors.name = "Nhập tên endpoint."
  if (!form.pathPattern.trim().startsWith("/")) errors.pathPattern = "Mẫu đường dẫn phải bắt đầu bằng /."
  if (!/^https?:\/\/[^\s/]+/i.test(form.destination.trim())) errors.destination = "Nhập địa chỉ đầy đủ, bắt đầu bằng http:// hoặc https://."
  if (form.removePrefix.trim() && !form.removePrefix.trim().startsWith("/")) errors.removePrefix = "Tiền tố cần bỏ phải bắt đầu bằng /."
  return errors
}

export function EndpointModal({ initial, groups, defaultGroupId, onClose, onSaved }) {
  const { toast } = useToast()
  const [form, setForm] = useState({
    groupId: initial?.groupId ?? defaultGroupId ?? "",
    name: initial?.name ?? "",
    pathPattern: initial?.pathPattern ?? "/v1/{**catch-all}",
    destination: initial?.destination ?? "",
    removePrefix: initial?.removePrefix ?? "",
  })
  const [errors, setErrors] = useState({})
  const { save, busy, error } = useSave()
  const bind = key => ({ value: form[key], onChange: event => { setForm(old => ({ ...old, [key]: event.target.value })); setErrors(old => ({ ...old, [key]: "" })) } })

  const group = groups.find(item => item.id === form.groupId)
  const preview = routePreview(window.location.origin, group?.path || "group", form.pathPattern.trim() || "/", form.destination.trim() || "http://backend", form.removePrefix)

  const submit = async () => {
    const problems = validate(form)
    setErrors(problems)
    if (Object.keys(problems).length) return
    // An empty prefix is sent as "", which the API stores as "strip only the group path".
    const fields = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]))
    const result = await save(() => initial
      ? send(`/api/management/endpoints/${initial.id}`, "PUT", buildFullPayload(initial, fields))
      : send("/api/management/endpoints", "POST", fields))
    if (!result.ok) return
    toast({ title: initial ? `Đã lưu endpoint ${fields.name}` : `Đã thêm endpoint ${fields.name}`, variant: "success" })
    onSaved()
  }

  return (
    <Modal title={initial ? "Sửa endpoint" : "Thêm endpoint"} onClose={onClose} onSubmit={submit} busy={busy} width={640} footer={<>
      <Button variant="outline" onClick={() => { if (!busy) onClose() }}>Hủy</Button>
      <Button type="submit" busy={busy}>{initial ? "Lưu thay đổi" : "Thêm endpoint"}</Button>
    </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Group" required error={errors.groupId} hint={initial && "Không đổi được group của endpoint đã tạo."}>
          {field => (
            <Select {...field} {...bind("groupId")} disabled={!!initial} data-autofocus={initial ? undefined : true}>
              {!group && <option value="">Chọn group</option>}
              {groups.map(item => <option key={item.id} value={item.id}>{item.name} · {groupPrefix(item.path)}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Tên" required error={errors.name}>
          {field => <Input {...field} {...bind("name")} data-autofocus={initial ? true : undefined} maxLength={200} autoComplete="off" placeholder="Ví dụ: chat-api" />}
        </Field>
      </div>
      <Field label="Mẫu đường dẫn sau group" required error={errors.pathPattern} hint="Bắt đầu bằng /. Không lặp lại đường dẫn của group.">
        {field => <Input {...field} {...bind("pathPattern")} className="font-mono text-label" maxLength={500} autoComplete="off" spellCheck={false} />}
      </Field>
      <Field label="Địa chỉ backend" required error={errors.destination}>
        {field => <Input {...field} {...bind("destination")} className="font-mono text-label" inputMode="url" autoComplete="off" spellCheck={false} placeholder="http://backend:8080" />}
      </Field>
      <Field label="Tiền tố cần bỏ" error={errors.removePrefix} hint="Để trống thì chỉ bỏ đường dẫn của group.">
        {field => <Input {...field} {...bind("removePrefix")} className="font-mono text-label" autoComplete="off" spellCheck={false} placeholder={`Mặc định: ${group ? groupPrefix(group.path) : "đường dẫn của group"}`} />}
      </Field>
      {!preview.matches && (
        <Notice tone="warning">Tiền tố <code>{preview.prefix}</code> không khớp với đường dẫn công khai, nên Gateway sẽ chuyển tiếp nguyên đường dẫn.</Notice>
      )}
      <Notice icon={false}>
        <dl className="grid gap-2">
          <div><dt className="text-note text-muted-foreground">URL công khai</dt><dd className="font-mono text-label [overflow-wrap:anywhere]">{preview.incoming}</dd></div>
          <div><dt className="text-note text-muted-foreground">Chuyển đến</dt><dd className="font-mono text-label [overflow-wrap:anywhere]">{preview.upstream}</dd></div>
        </dl>
      </Notice>
      {error && <Notice tone="danger" role="alert">{error}</Notice>}
    </Modal>
  )
}

export function DeleteEndpointModal({ endpoint, onClose, onDeleted }) {
  const { toast } = useToast()
  const { save, busy, error } = useSave()
  const confirm = async () => {
    if (!(await save(() => send(`/api/management/endpoints/${endpoint.id}`, "DELETE"))).ok) return
    toast({ title: `Đã xóa endpoint ${endpoint.name}`, variant: "success" })
    onDeleted()
  }
  return (
    <ConfirmModal title={`Xóa endpoint ${endpoint.name}?`} icon={Trash2} tone="danger" confirmLabel="Xóa endpoint" confirmVariant="danger" busyLabel="Đang xóa…" busy={busy} error={error} onConfirm={confirm} onClose={onClose}>
      <p>Mọi lượt gọi đến endpoint này sẽ lỗi ngay. Danh sách khóa API của nó cũng bị xóa. Không khôi phục được.</p>
    </ConfirmModal>
  )
}
