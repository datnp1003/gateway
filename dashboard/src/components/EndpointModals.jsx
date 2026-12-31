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
import { t } from "../lib/i18n.js"

function validate(form) {
  const errors = {}
  if (!form.groupId) errors.groupId = t("Choose a group.", "Chọn group.")
  if (!form.name.trim()) errors.name = t("Enter an endpoint name.", "Nhập tên endpoint.")
  if (!form.pathPattern.trim().startsWith("/")) errors.pathPattern = t("The path pattern must start with /.", "Mẫu đường dẫn phải bắt đầu bằng /.")
  if (!/^https?:\/\/[^\s/]+/i.test(form.destination.trim())) errors.destination = t("Enter a full address starting with http:// or https://.", "Nhập địa chỉ đầy đủ, bắt đầu bằng http:// hoặc https://.")
  if (form.removePrefix.trim() && !form.removePrefix.trim().startsWith("/")) errors.removePrefix = t("The prefix to remove must start with /.", "Tiền tố cần bỏ phải bắt đầu bằng /.")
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
    toast({ title: initial ? t(`Saved endpoint ${fields.name}`, `Đã lưu endpoint ${fields.name}`) : t(`Added endpoint ${fields.name}`, `Đã thêm endpoint ${fields.name}`), variant: "success" })
    onSaved()
  }

  return (
    <Modal title={initial ? t("Edit endpoint", "Sửa endpoint") : t("Add endpoint", "Thêm endpoint")} onClose={onClose} onSubmit={submit} busy={busy} width={640} footer={<>
      <Button variant="outline" onClick={() => { if (!busy) onClose() }}>{t("Cancel", "Hủy")}</Button>
      <Button type="submit" busy={busy}>{initial ? t("Save changes", "Lưu thay đổi") : t("Add endpoint", "Thêm endpoint")}</Button>
    </>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Group" required error={errors.groupId} hint={initial && t("The group cannot be changed after the endpoint is created.", "Không đổi được group của endpoint đã tạo.")}>
          {field => (
            <Select {...field} {...bind("groupId")} disabled={!!initial} data-autofocus={initial ? undefined : true}>
              {!group && <option value="">{t("Choose a group", "Chọn group")}</option>}
              {groups.map(item => <option key={item.id} value={item.id}>{item.name} · {groupPrefix(item.path)}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t("Name", "Tên")} required error={errors.name}>
          {field => <Input {...field} {...bind("name")} data-autofocus={initial ? true : undefined} maxLength={200} autoComplete="off" placeholder={t("Example: chat-api", "Ví dụ: chat-api")} />}
        </Field>
      </div>
      <Field label={t("Path pattern after the group", "Mẫu đường dẫn sau group")} required error={errors.pathPattern} hint={t("Starts with /. Do not repeat the group path.", "Bắt đầu bằng /. Không lặp lại đường dẫn của group.")}>
        {field => <Input {...field} {...bind("pathPattern")} className="font-mono text-label" maxLength={500} autoComplete="off" spellCheck={false} />}
      </Field>
      <Field label={t("Backend address", "Địa chỉ backend")} required error={errors.destination}>
        {field => <Input {...field} {...bind("destination")} className="font-mono text-label" inputMode="url" autoComplete="off" spellCheck={false} placeholder="http://backend:8080" />}
      </Field>
      <Field label={t("Prefix to remove", "Tiền tố cần bỏ")} error={errors.removePrefix} hint={t("Leave empty to remove only the group path.", "Để trống thì chỉ bỏ đường dẫn của group.")}>
        {field => <Input {...field} {...bind("removePrefix")} className="font-mono text-label" autoComplete="off" spellCheck={false} placeholder={t(`Default: ${group ? groupPrefix(group.path) : "the group path"}`, `Mặc định: ${group ? groupPrefix(group.path) : "đường dẫn của group"}`)} />}
      </Field>
      {!preview.matches && (
        <Notice tone="warning">{t("Prefix ", "Tiền tố ")}<code>{preview.prefix}</code>{t(" does not match the public path, so Gateway will forward the full path unchanged.", " không khớp với đường dẫn công khai, nên Gateway sẽ chuyển tiếp nguyên đường dẫn.")}</Notice>
      )}
      <Notice icon={false}>
        <dl className="grid gap-2">
          <div><dt className="text-note text-muted-foreground">{t("Public URL", "URL công khai")}</dt><dd className="font-mono text-label [overflow-wrap:anywhere]">{preview.incoming}</dd></div>
          <div><dt className="text-note text-muted-foreground">{t("Forwards to", "Chuyển đến")}</dt><dd className="font-mono text-label [overflow-wrap:anywhere]">{preview.upstream}</dd></div>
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
    toast({ title: t(`Deleted endpoint ${endpoint.name}`, `Đã xóa endpoint ${endpoint.name}`), variant: "success" })
    onDeleted()
  }
  return (
    <ConfirmModal title={t(`Delete endpoint ${endpoint.name}?`, `Xóa endpoint ${endpoint.name}?`)} icon={Trash2} tone="danger" confirmLabel={t("Delete endpoint", "Xóa endpoint")} confirmVariant="danger" busyLabel={t("Deleting…", "Đang xóa…")} busy={busy} error={error} onConfirm={confirm} onClose={onClose}>
      <p>{t("Every call to this endpoint will fail immediately. Its API lock list is deleted too. This cannot be undone.", "Mọi lượt gọi đến endpoint này sẽ lỗi ngay. Danh sách khóa API của nó cũng bị xóa. Không khôi phục được.")}</p>
    </ConfirmModal>
  )
}
