import { useState } from "react"
import { Lock, LockOpen, Trash2, TriangleAlert } from "lucide-react"
import Modal, { ConfirmModal } from "./ui/Modal"
import { Button } from "./ui/Button"
import { Chip } from "./ui/Chip"
import { Field, Input, Select } from "./ui/Field"
import { Notice } from "./ui/Notice"
import useSave from "../hooks/useSave"
import { API_METHODS, splitHeaders, validateHeaderNames, validateMethod, validatePath } from "../lib/apiAccess"
import { groupPrefix, pastedRulePath } from "../lib/groupPath"
import { cn } from "../lib/utils"
import { t } from "../lib/i18n.js"

const DUPLICATE = t("This API is already in the list.", "API này đã có trong danh sách.")

export function RuleChip({ open }) {
  return open ? <Chip tone="success" icon={LockOpen}>{t("Open", "Mở")}</Chip> : <Chip tone="warning" icon={Lock}>{t("Locked", "Khóa")}</Chip>
}

/** `onSave({ method, path, isEnabled })` gets the path without the group part. */
export function RuleModal({ initial, rules, groupPath, onSave, onClose }) {
  const [form, setForm] = useState({ method: initial?.method ?? "GET", path: initial?.path ?? "/", isEnabled: initial?.isEnabled ?? true })
  const [invalid, setInvalid] = useState({})
  const { save, busy, error } = useSave()
  const prefix = groupPrefix(groupPath)
  const set = changes => { setForm(old => ({ ...old, ...changes })); setInvalid({}) }

  const submit = async () => {
    const path = form.path.trim()
    const problems = { method: validateMethod(form.method), path: validatePath(path) }
    if (!problems.path && rules.some(rule => rule.id !== initial?.id && rule.method === form.method && rule.path === path)) problems.path = DUPLICATE
    setInvalid(problems)
    if (problems.method || problems.path) return
    await save(() => onSave({ ...form, path }))
  }
  const pathError = invalid.path || (error === DUPLICATE ? error : "")

  return (
    <Modal title={initial ? t("Edit API", "Sửa API") : t("Add API to the list", "Thêm API vào danh sách")} onClose={onClose} onSubmit={submit} busy={busy} footer={<>
      <Button variant="outline" onClick={() => { if (!busy) onClose() }}>{t("Cancel", "Hủy")}</Button>
      <Button type="submit" busy={busy}>{initial ? t("Save changes", "Lưu thay đổi") : t("Add API", "Thêm API")}</Button>
    </>}>
      <Field label="Method" required error={invalid.method} hint={t("Opening GET does not open HEAD or OPTIONS. Add one row for each method you need.", "Mở GET không mở theo HEAD hay OPTIONS. Cần method nào thì thêm một dòng cho method đó.")}>
        {field => (
          <Select {...field} data-autofocus className="font-mono" value={form.method} onChange={event => set({ method: event.target.value })}>
            {API_METHODS.map(method => <option key={method}>{method}</option>)}
          </Select>
        )}
      </Field>
      <Field label={t("Exact path", "Đường dẫn chính xác")} required error={pathError} hint={t("Must match the called path exactly. Case-sensitive, without the query string.", "Phải trùng hoàn toàn với đường dẫn được gọi, phân biệt chữ hoa và chữ thường, không kèm query string.")}>
        {field => (
          <div className="flex min-w-0">
            {prefix && <span id={`${field.id}-group`} title={t("Group path, not editable here", "Đường dẫn của group, không sửa ở đây")} className="flex max-w-[45%] shrink-0 items-center rounded-l-control border border-r-0 border-field bg-secondary px-3 font-mono text-label text-muted-foreground"><span className="sr-only">{t("Fixed group part: ", "Phần cố định của group: ")}</span><span className="truncate">{prefix}</span></span>}
            <Input {...field} aria-describedby={[prefix && `${field.id}-group`, field["aria-describedby"]].filter(Boolean).join(" ")} className={cn("font-mono text-label", prefix && "rounded-l-none")}
              autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="/v1/models" value={form.path}
              onChange={event => set({ path: event.target.value })}
              onPaste={event => {
                const text = event.clipboardData.getData("text")
                const path = pastedRulePath(groupPath, text)
                // Only a pasted full URL or full public path is rewritten; anything else pastes as usual.
                if (path !== text.trim()) { event.preventDefault(); set({ path }) }
              }} />
          </div>
        )}
      </Field>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-label font-medium">{t("Status", "Trạng thái")}</legend>
        <div className="flex flex-wrap gap-3">
          {[true, false].map(open => (
            <label key={String(open)} className="inline-flex min-h-10 items-center gap-2 rounded-control border border-field px-3 has-checked:border-primary has-checked:bg-selected max-lg:min-h-11 max-lg:flex-1">
              <input type="radio" name="rule-state" className="size-4 accent-primary" checked={form.isEnabled === open} onChange={() => set({ isEnabled: open })} />
              <RuleChip open={open} />
            </label>
          ))}
        </div>
      </fieldset>
      {error && error !== DUPLICATE && <Notice tone="danger" role="alert">{error}</Notice>}
    </Modal>
  )
}

export function HeaderModal({ headers, onSave, onClose }) {
  const [name, setName] = useState("")
  const [invalid, setInvalid] = useState("")
  const { save, busy, error } = useSave()
  const submit = async () => {
    const added = splitHeaders(name)
    const next = [...headers, ...added].join(", ")
    const repeated = added.some((item, index) => [...headers, ...added.slice(0, index)].some(header => header.toLowerCase() === item.toLowerCase()))
    const problem = !added.length ? t("Enter a header name.", "Nhập tên header.") : validateHeaderNames(next) || (repeated ? t("This header is already in the list.", "Header này đã có trong danh sách.") : "")
    setInvalid(problem)
    if (!problem) await save(() => onSave(next, added.join(", ")))
  }
  return (
    <Modal title={t("Add a header to remove", "Thêm header cần xóa")} onClose={onClose} onSubmit={submit} busy={busy} width={480} footer={<>
      <Button variant="outline" onClick={() => { if (!busy) onClose() }}>{t("Cancel", "Hủy")}</Button>
      <Button type="submit" busy={busy}>{t("Add header", "Thêm header")}</Button>
    </>}>
      <Field label={t("Header name", "Tên header")} required hint={t("Not case-sensitive.", "Không phân biệt chữ hoa, chữ thường.")} error={invalid || error}>
        {field => <Input {...field} data-autofocus className="font-mono text-label" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="X-Debug" value={name} onChange={event => { setName(event.target.value); setInvalid("") }} />}
      </Field>
    </Modal>
  )
}

const PathBox = ({ children }) => <code className="block rounded-control bg-secondary px-3 py-2 text-label [overflow-wrap:anywhere]">{children}</code>

/** Confirms one change. `run` saves it and closes the popup; a failure stays on screen. */
export function AccessConfirm({ kind, endpoint, summary, openApis, api, lastOpen, header, run, onClose, onAddApi }) {
  const { save, busy, error } = useSave()
  const confirm = () => save(run)
  const common = { busy, error, onClose, onConfirm: confirm }

  if (kind === "lock" && summary.open === 0) {
    const empty = summary.total === 0
    return (
      <Modal title={empty ? t("The list is empty", "Danh sách đang trống") : t("No API is open", "Chưa có API nào đang mở")} icon={TriangleAlert} tone="danger" onClose={onClose} busy={busy} width={480} footer={<>
        <Button variant="outline" busy={busy} busyLabel={t("Locking…", "Đang khóa…")} onClick={confirm}>{t("Lock everything anyway", "Vẫn khóa tất cả")}</Button>
        <Button data-autofocus onClick={() => { if (!busy) (empty ? onAddApi : onClose)() }}>{empty ? t("Add an API first", "Thêm API trước") : t("Go back and open an API", "Quay lại mở API")}</Button>
      </>}>
        <p>{t("If you lock now, every API of ", "Nếu khóa bây giờ, toàn bộ API của ")}{endpoint.name}{t(" will be rejected. ", " sẽ bị từ chối. ")}{empty ? t("Add the APIs you need first.", "Hãy thêm API cần mở trước.") : t("Open the APIs you need first.", "Hãy mở API cần dùng trước.")}</p>
        {error && <Notice tone="danger" role="alert">{error}</Notice>}
      </Modal>
    )
  }
  if (kind === "lock") return (
    <ConfirmModal {...common} title={t("Open only the listed APIs?", "Chỉ mở API trong danh sách?")} icon={Lock} tone="warning" confirmLabel={t("Lock to the list", "Khóa theo danh sách")} busyLabel={t("Locking…", "Đang khóa…")}>
      <p>{summary.open}{t(` ${summary.open === 1 ? "open API keeps" : "open APIs keep"} working. Every other API of `, " API đang mở vẫn gọi được. Mọi API khác của ")}{endpoint.name}{t(" will be rejected immediately.", " sẽ bị từ chối ngay.")}</p>
      <ul aria-label={t("Open APIs", "API đang mở")} className="grid max-h-48 gap-1 overflow-y-auto rounded-control bg-secondary px-3 py-2 font-mono text-label [overflow-wrap:anywhere]">{openApis.map(item => <li key={item}>{item}</li>)}</ul>
    </ConfirmModal>
  )
  if (kind === "unlock") return (
    <ConfirmModal {...common} title={t(`Open every API of ${endpoint.name}?`, `Mở tất cả API của ${endpoint.name}?`)} icon={LockOpen} tone="success" confirmLabel={t("Open all", "Mở tất cả")} busyLabel={t("Opening…", "Đang mở…")}>
      <p>{summary.total > summary.open ? t(`${summary.total - summary.open} locked ${summary.total - summary.open === 1 ? "API" : "APIs"} and every API outside the list`, `${summary.total - summary.open} API đang khóa và mọi API ngoài danh sách`) : t("Every API outside the list", "Mọi API ngoài danh sách")}{t(" will be callable immediately. The list is kept.", " sẽ gọi được ngay. Danh sách vẫn được giữ lại.")}</p>
    </ConfirmModal>
  )
  if (kind === "lockRule") return (
    <ConfirmModal {...common} title={t("Lock this API?", "Khóa API này?")} icon={Lock} tone="warning" confirmLabel={t("Lock API", "Khóa API")} busyLabel={t("Locking…", "Đang khóa…")}>
      <PathBox>{api}</PathBox>
      <p>{t("New calls to this API will be rejected immediately.", "Các lượt gọi mới đến API này sẽ bị từ chối ngay.")}</p>
      {lastOpen && <Notice tone="warning">{t("This is the last open API. Once locked, every API of ", "Đây là API cuối cùng đang mở. Khóa xong, toàn bộ API của ")}{endpoint.name}{t(" will be rejected.", " sẽ bị từ chối.")}</Notice>}
    </ConfirmModal>
  )
  if (kind === "deleteRule") return (
    <ConfirmModal {...common} title={t("Remove API from the list?", "Xóa API khỏi danh sách?")} icon={Trash2} tone="danger" confirmLabel={t("Remove API", "Xóa API")} confirmVariant="danger" busyLabel={t("Removing…", "Đang xóa…")}>
      <PathBox>{api}</PathBox>
      <p>{t("APIs outside the list are rejected while the endpoint is locked.", "API ngoài danh sách sẽ bị từ chối khi endpoint đang khóa.")}</p>
      {lastOpen && <Notice tone="warning">{t("This is the last open API. Once removed, every API of ", "Đây là API cuối cùng đang mở. Xóa xong, toàn bộ API của ")}{endpoint.name}{t(" will be rejected.", " sẽ bị từ chối.")}</Notice>}
    </ConfirmModal>
  )
  return (
    <ConfirmModal {...common} title={t(`Stop removing header ${header}?`, `Ngừng xóa header ${header}?`)} icon={Trash2} tone="danger" confirmLabel={t("Remove from list", "Xóa khỏi danh sách")} confirmVariant="danger" busyLabel={t("Removing…", "Đang xóa…")}>
      <p>{t("This header will be sent to the backend from the next call.", "Header này sẽ được gửi đến backend từ lượt gọi tiếp theo.")}</p>
    </ConfirmModal>
  )
}
