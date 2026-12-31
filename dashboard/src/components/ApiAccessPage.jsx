import { useState } from "react"
import { ArrowLeft, List, Pencil, Plus, SearchX, Trash2 } from "lucide-react"
import { AccessConfirm, HeaderModal, RuleChip, RuleModal } from "./ApiAccessModals"
import { Button } from "./ui/Button"
import { AccessChip, MethodBadge } from "./ui/Chip"
import { Field } from "./ui/Field"
import { Notice } from "./ui/Notice"
import { SearchInput } from "./ui/SearchInput"
import { Card, Empty, StaleNotice } from "./ui/States"
import { Switch } from "./ui/Switch"
import useSave from "../hooks/useSave"
import { useToast } from "../hooks/useToast"
import useWide from "../hooks/useWide"
import { accessSummary, createRule, deleteRule, setRestricted, setStrippedHeaders, splitHeaders, updateRule } from "../lib/apiAccess"
import { joinGroupPath, publicEndpointUrl } from "../lib/groupPath"
import { cn } from "../lib/utils"
import { t } from "../lib/i18n.js"

const MODES = [
  [false, t("Open all", "Mở tất cả"), t("Every API of this endpoint can be called.", "Mọi API của endpoint này đều gọi được.")],
  [true, t("Open listed APIs only", "Chỉ mở API trong danh sách"), t("Gateway rejects any API that is locked or not in the list.", "API không có trong danh sách, hoặc đang khóa, sẽ bị Gateway từ chối.")],
]
const FILTERS = [["all", t("All", "Tất cả")], ["open", t("Open", "Đang mở")], ["locked", t("Locked", "Đang khóa")]]

function ModeCard({ restricted, onPick }) {
  return (
    <Card as="fieldset" className="p-6 max-lg:p-4">
      <legend className="float-left mb-4 w-full text-heading font-semibold">{t("Mode", "Chế độ")}</legend>
      <div className="clear-both grid gap-4 lg:grid-cols-2 max-lg:gap-3">
        {MODES.map(([value, title, description]) => (
          <label key={title} className={cn("flex gap-3 rounded-card border p-4", restricted === value ? "border-primary bg-selected ring-1 ring-primary" : "border-field hover:bg-secondary")}>
            {/* Stays on the saved mode until the confirmation has been saved. */}
            <input type="radio" name="api-mode" className="mt-0.5 size-4 shrink-0 accent-primary" checked={restricted === value} onChange={() => onPick(value)} aria-describedby={`mode-${value}`} />
            <span className="grid gap-1"><span className="font-semibold">{title}</span><span id={`mode-${value}`} className="text-label text-muted-foreground">{description}</span></span>
          </label>
        ))}
      </div>
    </Card>
  )
}

function RuleSwitch({ rule, name, busy, onToggle }) {
  return (
    <span className="inline-flex items-center gap-3">
      <Switch checked={rule.isEnabled} busy={busy} onChange={onToggle} label={t(`Open ${name}`, `Mở ${name}`)} />
      {busy ? <span className="text-label text-muted-foreground">{t("Saving…", "Đang lưu…")}</span> : <RuleChip open={rule.isEnabled} />}
    </span>
  )
}

function RuleActions({ name, onEdit, onDelete }) {
  return <>
    <Button variant="outline" size="xs" icon={Pencil} onClick={onEdit} aria-label={t(`Edit ${name}`, `Sửa ${name}`)}>{t("Edit", "Sửa")}</Button>
    <Button variant="outlineDanger" size="xs" icon={Trash2} onClick={onDelete} aria-label={t(`Remove ${name}`, `Xóa ${name}`)}>{t("Remove", "Xóa")}</Button>
  </>
}

function Rules({ rows, rowProps }) {
  const wide = useWide()
  if (!wide) return (
    <ul className="grid gap-3">
      {rows.map(({ rule, path, name }) => {
        const { onEdit, onDelete, ...state } = rowProps(rule, name)
        return (
          <li key={rule.id} className="grid gap-3 rounded-control border p-3">
            <p className="flex items-start gap-2"><MethodBadge method={rule.method} /><code className="min-w-0 text-label leading-6 [overflow-wrap:anywhere]">{path}</code></p>
            <RuleSwitch rule={rule} name={name} {...state} />
            <div className="grid grid-cols-2 gap-3"><RuleActions name={name} onEdit={onEdit} onDelete={onDelete} /></div>
          </li>
        )
      })}
    </ul>
  )
  return (
    <div className="overflow-hidden rounded-control border">
      <table className="w-full border-collapse text-left">
        <thead className="bg-background text-label text-muted-foreground">
          <tr>{["Method", t("Exact path", "Đường dẫn chính xác"), t("Status", "Trạng thái"), t("Actions", "Thao tác")].map((label, index) => <th key={label} scope="col" className={cn("px-4 py-2.5 font-semibold", index === 3 && "text-right")}>{label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map(({ rule, path, name }) => {
            const { onEdit, onDelete, ...state } = rowProps(rule, name)
            return (
              <tr key={rule.id} className="h-13 border-t hover:bg-background">
                <td className="w-28 px-4"><MethodBadge method={rule.method} /></td>
                <td className="px-4 py-2 font-mono text-label [overflow-wrap:anywhere]">{path}</td>
                <td className="w-48 px-4"><RuleSwitch rule={rule} name={name} {...state} /></td>
                <td className="w-48 px-4"><div className="flex justify-end gap-2"><RuleActions name={name} onEdit={onEdit} onDelete={onDelete} /></div></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Every action saves at once. `onChange` shows the saved result straight away;
 * the endpoint itself always comes from the polled list, so nothing is kept twice.
 */
export default function ApiAccessPage({ endpoint, group, stale, onRetry, onBack, onChange }) {
  const { toast } = useToast()
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("all")
  // { kind: "rule" | "header" | <AccessConfirm kind>, rule?, api?, header? }
  const [modal, setModal] = useState(null)
  const [savingRule, setSavingRule] = useState(null)
  const { save } = useSave()

  const rules = endpoint.apiRules ?? []
  const restricted = !!endpoint.restrictToApiRules
  const headers = splitHeaders(endpoint.strippedRequestHeaders)
  const summary = accessSummary(endpoint)
  const rows = rules.map(rule => {
    const path = joinGroupPath(group?.path, rule.path)
    return { rule, path, name: `${rule.method} ${path}` }
  })
  const counts = { all: summary.total, open: summary.open, locked: summary.total - summary.open }
  const term = search.trim().toLowerCase()
  const shown = rows.filter(({ rule, name }) => (filter === "all" || rule.isEnabled === (filter === "open")) && name.toLowerCase().includes(term))

  const done = (title, focusId) => {
    toast({ title, variant: "success" })
    setModal(null)
    if (focusId) requestAnimationFrame(() => document.getElementById(focusId)?.focus())
  }
  const setMode = value => async () => {
    await setRestricted(endpoint.id, value)
    onChange({ restrictToApiRules: value })
    done(value ? t(`Locked ${endpoint.name} to the list`, `Đã khóa ${endpoint.name} theo danh sách`) : t(`Opened every API of ${endpoint.name}`, `Đã mở tất cả API của ${endpoint.name}`))
  }
  const setRuleOpen = async (rule, isEnabled) => {
    await updateRule(endpoint.id, rule.id, { isEnabled })
    onChange(old => ({ apiRules: old.apiRules.map(item => item.id === rule.id ? { ...item, isEnabled } : item) }))
  }
  const toggleRule = async (rule, name) => {
    // Closing an API only cuts off callers while the list is in force, so only then ask first.
    if (rule.isEnabled && restricted) { setModal({ kind: "lockRule", rule, api: name }); return }
    setSavingRule(rule.id)
    const result = await save(() => setRuleOpen(rule, !rule.isEnabled))
    setSavingRule(null)
    if (result.ok) toast({ title: t(`${rule.isEnabled ? "Locked" : "Opened"} ${name}`, `${rule.isEnabled ? "Đã khóa" : "Đã mở"} ${name}`), variant: "success" })
    else if (result.error) toast({ title: result.error, variant: "destructive" })
  }
  const saveRule = async form => {
    const name = `${form.method} ${joinGroupPath(group?.path, form.path)}`
    if (modal.rule) {
      await updateRule(endpoint.id, modal.rule.id, form)
      onChange(old => ({ apiRules: old.apiRules.map(item => item.id === modal.rule.id ? { ...item, ...form } : item) }))
      done(t(`Saved ${name}`, `Đã lưu ${name}`))
    } else {
      const created = await createRule(endpoint.id, form)
      onChange(old => ({ apiRules: created?.id ? [...(old.apiRules ?? []), created] : old.apiRules }))
      done(t(`Added ${name}`, `Đã thêm ${name}`), "add-api")
    }
  }
  const saveHeaders = async (value, title, focusId) => {
    await setStrippedHeaders(endpoint.id, value)
    onChange({ strippedRequestHeaders: value || null })
    done(title, focusId)
  }

  const confirmRun = {
    lock: setMode(true),
    unlock: setMode(false),
    lockRule: async () => { await setRuleOpen(modal.rule, false); done(t(`Locked ${modal.api}`, `Đã khóa ${modal.api}`)) },
    deleteRule: async () => {
      await deleteRule(endpoint.id, modal.rule.id)
      onChange(old => ({ apiRules: old.apiRules.filter(item => item.id !== modal.rule.id) }))
      done(t(`Removed ${modal.api} from the list`, `Đã xóa ${modal.api} khỏi danh sách`), "add-api")
    },
    header: () => saveHeaders(headers.filter(item => item !== modal.header).join(", "), t(`Header ${modal.header} is no longer removed`, `Đã ngừng xóa header ${modal.header}`), "add-header"),
  }
  const addApi = () => setModal({ kind: "rule" })
  const isLastOpen = rule => restricted && rule?.isEnabled && summary.open === 1

  return (
    <div className="grid gap-6 max-lg:gap-4">
      <div className="flex flex-wrap items-center gap-4 max-lg:grid max-lg:gap-3">
        <Button variant="outline" icon={ArrowLeft} onClick={onBack} className="max-lg:justify-self-start">{t("Back to Endpoints", "Quay lại Endpoints")}</Button>
        <p className="text-heading font-semibold [overflow-wrap:anywhere] lg:hidden">{endpoint.name}</p>
        <code className="min-w-0 rounded-control border bg-card px-3 py-2 text-label [overflow-wrap:anywhere]">{publicEndpointUrl(window.location.origin, group?.path, endpoint.pathPattern)}</code>
        <AccessChip summary={summary} className="max-lg:min-h-10 lg:ml-auto" />
      </div>
      {stale && <StaleNotice onRetry={onRetry} />}

      <ModeCard restricted={restricted} onPick={value => setModal({ kind: value ? "lock" : "unlock" })} />

      <Card className="grid gap-4 p-6 max-lg:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-heading font-semibold">{t("API list", "Danh sách API")}</h2>
          <Button id="add-api" icon={Plus} onClick={addApi} className="max-lg:w-full">{t("Add API", "Thêm API")}</Button>
        </div>
        {!restricted && <Notice>{t("The list has no effect while everything is open. Add APIs here first, then choose Open listed APIs only.", "Danh sách chưa có tác dụng vì endpoint đang mở tất cả. Thêm API vào đây trước, rồi chọn Chỉ mở API trong danh sách.")}</Notice>}
        {rules.length === 0 ? (
          <Empty icon={List} title={t("No APIs in the list yet", "Chưa có API nào trong danh sách")} description={t("Add the method and exact path of each API you want to allow.", "Thêm method và đường dẫn chính xác của API bạn muốn cho gọi.")} action={<Button variant="outline" icon={Plus} onClick={addApi}>{t("Add the first API", "Thêm API đầu tiên")}</Button>} />
        ) : <>
          <div className="flex flex-wrap items-end justify-between gap-4 max-lg:grid max-lg:grid-cols-1 max-lg:gap-3">
            <Field label={t("Search APIs", "Tìm API")} className="lg:w-80">
              {field => <SearchInput {...field} value={search} onChange={event => setSearch(event.target.value)} placeholder={t("Method or path", "Method hoặc đường dẫn")} />}
            </Field>
            <div role="group" aria-label={t("Filter by status", "Lọc theo trạng thái")} className="flex max-lg:flex-wrap max-lg:gap-2 lg:rounded-control lg:border lg:border-field lg:p-0.5">
              {FILTERS.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
                  className={cn("min-h-9 px-3 text-label font-semibold max-lg:min-h-11 max-lg:rounded-full max-lg:border max-lg:border-field max-lg:px-3.5 lg:rounded-md",
                    filter === key ? "bg-selected text-primary max-lg:border-primary max-lg:bg-primary max-lg:text-white" : "text-muted-foreground hover:bg-secondary")}>
                  {label} {counts[key]}
                </button>
              ))}
            </div>
          </div>
          {shown.length ? (
            <Rules rows={shown} rowProps={(rule, name) => ({
              busy: savingRule === rule.id,
              onToggle: () => toggleRule(rule, name),
              onEdit: () => setModal({ kind: "rule", rule }),
              onDelete: () => setModal({ kind: "deleteRule", rule, api: name }),
            })} />
          ) : <Empty icon={SearchX} title={t("No APIs match the filters", "Không có API nào khớp bộ lọc")} action={<Button variant="outline" onClick={() => { setSearch(""); setFilter("all") }}>{t("Clear filters", "Xóa bộ lọc")}</Button>} />}
        </>}
      </Card>

      <Card className="grid gap-4 p-6 max-lg:p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <h2 className="text-heading font-semibold">{t("Headers removed before forwarding", "Header bị xóa trước khi chuyển tiếp")}</h2>
            <p className="text-muted-foreground">{t("Gateway strips these headers from the request before sending it to the backend.", "Gateway bỏ các header này khỏi yêu cầu rồi mới gửi đến backend.")}</p>
          </div>
          <Button id="add-header" variant="outline" icon={Plus} onClick={() => setModal({ kind: "headerAdd" })} className="max-lg:hidden">{t("Add header", "Thêm header")}</Button>
        </div>
        {headers.length ? (
          <ul className="divide-y rounded-control border">
            {headers.map(header => (
              <li key={header} className="flex min-h-13 items-center justify-between gap-3 px-4 py-2">
                <code className="min-w-0 text-label [overflow-wrap:anywhere]">{header}</code>
                <Button variant="outlineDanger" size="xs" icon={Trash2} onClick={() => setModal({ kind: "header", header })} aria-label={t(`Stop removing header ${header}`, `Ngừng xóa header ${header}`)}>{t("Remove", "Xóa")}</Button>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-control bg-background px-4 py-3 text-muted-foreground">{t("No headers are removed.", "Chưa xóa header nào.")}</p>}
        <Button variant="outline" icon={Plus} onClick={() => setModal({ kind: "headerAdd" })} className="lg:hidden">{t("Add header", "Thêm header")}</Button>
      </Card>

      {modal?.kind === "rule" && <RuleModal initial={modal.rule} rules={rules} groupPath={group?.path} onSave={saveRule} onClose={() => setModal(null)} />}
      {modal?.kind === "headerAdd" && <HeaderModal headers={headers} onSave={(value, added) => saveHeaders(value, t(`Added header ${added}`, `Đã thêm header ${added}`))} onClose={() => setModal(null)} />}
      {confirmRun[modal?.kind] && (
        <AccessConfirm key={modal.kind} kind={modal.kind} endpoint={endpoint} summary={summary} openApis={rows.filter(row => row.rule.isEnabled).map(row => row.name)}
          api={modal.api} header={modal.header} lastOpen={isLastOpen(modal.rule)} run={confirmRun[modal.kind]} onClose={() => setModal(null)} onAddApi={addApi} />
      )}
    </div>
  )
}
