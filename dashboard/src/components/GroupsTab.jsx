import { useState } from "react"
import { Ban, ChevronRight, Folder, Link2, Pencil, Plus, SearchX, Shield, Trash2 } from "lucide-react"
import { DeleteGroupModal, DisableGroupModal, GroupModal } from "./GroupModals"
import { IpRangesModal } from "./PolicyModals"
import { Button } from "./ui/Button"
import { Chip } from "./ui/Chip"
import { Field } from "./ui/Field"
import { SearchInput } from "./ui/SearchInput"
import { Card, Empty, LoadError, Loading, StaleNotice } from "./ui/States"
import { Switch } from "./ui/Switch"
import { useFetchWithRefetch } from "../hooks/useFetch"
import useSave from "../hooks/useSave"
import { useToast } from "../hooks/useToast"
import { send } from "../lib/api"
import { groupPrefix } from "../lib/groupPath"
import { splitRanges } from "../lib/policyPayload"
import { t } from "../lib/i18n.js"

const groupUrl = id => `/api/management/groups/${id}`
const endpointCount = group => group.endpointCount ?? group.endpoints?.length ?? 0
const rangesLabel = value => { const count = splitRanges(value).length; return count ? t(`${count} ${count === 1 ? "range" : "ranges"}`, `${count} dải`) : t("not set", "chưa đặt") }

function GroupCard({ group, onOpen, onEnable }) {
  const { save, busy } = useSave()
  const actions = <>
    <Button variant="outline" size="sm" icon={Pencil} onClick={() => onOpen("edit")} aria-label={t(`Edit group ${group.name}`, `Sửa group ${group.name}`)}>{t("Edit", "Sửa")}</Button>
    <Button variant="outlineDanger" size="sm" icon={Trash2} onClick={() => onOpen("delete")} aria-label={t(`Delete group ${group.name}`, `Xóa group ${group.name}`)}>{t("Delete", "Xóa")}</Button>
  </>
  const policies = [
    ["allow", `Allow IPs: ${rangesLabel(group.allowedIpRanges)}`],
    ["block", `Block IPs: ${rangesLabel(group.blockedIpRanges)}`],
  ]
  return (
    <Card as="li" className="grid gap-4 p-5 max-lg:p-4">
      <div className="flex items-start justify-between gap-4 border-b pb-4 max-lg:border-0 max-lg:pb-0">
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h2 className="text-heading font-semibold [overflow-wrap:anywhere]">{group.name}</h2>
            <code className="rounded-md bg-secondary px-2 py-0.5 text-note [overflow-wrap:anywhere]">{groupPrefix(group.path) || "/"}</code>
            {!group.isEnabled && <Chip icon={Ban}>{t("Off: endpoints inside cannot be called", "Đang tắt: endpoint bên trong không gọi được")}</Chip>}
          </div>
          <p className="text-muted-foreground [overflow-wrap:anywhere]">{group.description || t("No description", "Chưa có mô tả")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="inline-flex items-center gap-2">
            <span className="text-label font-semibold">{busy ? t("Saving…", "Đang lưu…") : group.isEnabled ? t("On", "Bật") : t("Off", "Tắt")}</span>
            <Switch checked={group.isEnabled} busy={busy} label={t(`Enable group ${group.name}`, `Bật group ${group.name}`)} onChange={() => group.isEnabled ? onOpen("disable") : save(onEnable)} />
          </span>
          <div className="flex gap-3 max-lg:hidden">{actions}</div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-label text-muted-foreground"><Link2 size={16} aria-hidden="true" />{endpointCount(group)} endpoint</span>
        <div className="flex gap-2 max-lg:grid max-lg:w-full">
          {policies.map(([key, label]) => (
            <Button key={key} variant="outline" size="xs" onClick={() => onOpen(key)} aria-label={`${label}, group ${group.name}`} className="max-lg:justify-start max-lg:text-label">
              {key === "allow" ? <Shield size={16} aria-hidden="true" /> : <Ban size={16} aria-hidden="true" />}{label}<ChevronRight size={16} aria-hidden="true" className="ml-auto lg:hidden" />
            </Button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:hidden">{actions}</div>
    </Card>
  )
}

export default function GroupsTab() {
  const { toast } = useToast()
  const [search, setSearch] = useState("")
  // { kind: "create" | "edit" | "delete" | "disable" | "allow" | "block", group }
  const [modal, setModal] = useState(null)
  const { data, loading, error, refetch, setData } = useFetchWithRefetch("/api/management/groups", 5000)

  const term = search.trim().toLowerCase()
  const shown = (data ?? []).filter(group => `${group.name} ${groupPrefix(group.path)} ${group.description ?? ""}`.toLowerCase().includes(term))

  const update = async (group, changes) => {
    await send(groupUrl(group.id), "PUT", changes)
    const kept = Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, value === "" ? null : value]))
    setData(old => old?.map(item => item.id === group.id ? { ...item, ...kept } : item))
    refetch()
  }
  const enable = group => async () => {
    try {
      await update(group, { isEnabled: true })
      toast({ title: t(`Enabled group ${group.name}`, `Đã bật group ${group.name}`), variant: "success" })
    } catch (ex) {
      toast({ title: ex.message, variant: "destructive" })
    }
  }
  const target = modal?.group
  const close = () => setModal(null)
  const saved = () => { close(); refetch() }
  const create = () => setModal({ kind: "create" })

  return (
    <div className="grid gap-4">
      <Card className="flex items-end gap-4 p-4 max-lg:grid max-lg:gap-3">
        <Field label={t("Search groups", "Tìm group")} className="flex-1">
          {field => <SearchInput {...field} value={search} onChange={event => setSearch(event.target.value)} placeholder={t("Name, path or description", "Tên, đường dẫn hoặc mô tả")} />}
        </Field>
        <Button id="add-group" icon={Plus} onClick={create}>{t("Add group", "Thêm group")}</Button>
      </Card>

      {error && data && <StaleNotice onRetry={refetch} />}
      {!data && loading && <Loading label={t("Loading groups…", "Đang tải group…")} />}
      {!data && !loading && <LoadError title={t("Could not load groups", "Không tải được danh sách group")} onRetry={refetch} />}
      {data?.length > 0 && <p role="status" className="text-label text-muted-foreground">{shown.length}{t(` ${shown.length === 1 ? "group" : "groups"}. Turning a group off stops calls to every endpoint inside it.`, " group. Tắt một group thì mọi endpoint bên trong ngừng nhận lượt gọi.")}</p>}
      {data?.length === 0 && <Empty icon={Folder} title={t("No groups yet", "Chưa có group nào")} description={t("Create a group first, then add endpoints to it.", "Tạo group trước, rồi thêm endpoint vào group đó.")} action={<Button icon={Plus} onClick={create}>{t("Add group", "Thêm group")}</Button>} />}
      {data?.length > 0 && !shown.length && <Empty icon={SearchX} title={t("No groups match the filters", "Không có group nào khớp bộ lọc")} description={t("Try a different search.", "Thử thay đổi từ khóa tìm kiếm của bạn.")} action={<Button variant="outline" onClick={() => setSearch("")}>{t("Clear filters", "Xóa bộ lọc")}</Button>} />}

      {shown.length > 0 && <ul className="grid gap-4">{shown.map(group => <GroupCard key={group.id} group={group} onOpen={kind => setModal({ kind, group })} onEnable={enable(group)} />)}</ul>}

      {modal?.kind === "create" && <GroupModal onClose={close} onSaved={saved} />}
      {modal?.kind === "edit" && <GroupModal initial={target} onClose={close} onSaved={saved} />}
      {modal?.kind === "delete" && <DeleteGroupModal group={target} count={endpointCount(target)} onClose={close} onDeleted={() => { saved(); requestAnimationFrame(() => document.getElementById("add-group")?.focus()) }} />}
      {modal?.kind === "disable" && <DisableGroupModal group={target} count={endpointCount(target)} onClose={close} onConfirm={async () => {
        await update(target, { isEnabled: false })
        toast({ title: t(`Disabled group ${target.name}`, `Đã tắt group ${target.name}`), variant: "success" })
        close()
      }} />}
      {modal?.kind === "allow" && <IpRangesModal kind="Allow" name={target.name} value={target.allowedIpRanges} label={t("IP ranges, one per line", "Dải IP, mỗi dòng một dải")}
        description={t("Applies to every endpoint in the group. Only listed IPs can call, all others are rejected.", "Áp dụng cho mọi endpoint trong group. Chỉ các IP trong danh sách được gọi, IP khác bị từ chối.")} onSave={value => update(target, { allowedIpRanges: value })} onClose={close} />}
      {modal?.kind === "block" && <IpRangesModal kind="Block" name={target.name} value={target.blockedIpRanges} label={t("IP ranges, one per line", "Dải IP, mỗi dòng một dải")}
        description={t("Applies to every endpoint in the group. Listed IPs are rejected.", "Áp dụng cho mọi endpoint trong group. IP trong danh sách bị từ chối.")} onSave={value => update(target, { blockedIpRanges: value })} onClose={close} />}
    </div>
  )
}
