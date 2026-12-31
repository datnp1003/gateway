import { useEffect, useState } from "react"
import { ArrowRight, Ban, Copy, FolderPlus, Gauge, Lock, Pencil, Plus, SearchX, Server, Shield, Trash2 } from "lucide-react"
import ApiAccessPage from "./ApiAccessPage"
import { DeleteEndpointModal, EndpointModal } from "./EndpointModals"
import { IpRangesModal, RateLimitModal } from "./PolicyModals"
import { Button } from "./ui/Button"
import { AccessChip, Chip } from "./ui/Chip"
import { Field, Select } from "./ui/Field"
import { SearchInput } from "./ui/SearchInput"
import { Card, Empty, LoadError, Loading, StaleNotice } from "./ui/States"
import { Switch } from "./ui/Switch"
import { useFetchWithRefetch } from "../hooks/useFetch"
import useSave from "../hooks/useSave"
import { useToast } from "../hooks/useToast"
import { send } from "../lib/api"
import { accessSummary } from "../lib/apiAccess"
import { buildFullPayload } from "../lib/endpointPayload"
import { formatNumber } from "../lib/format"
import { groupPrefix, publicEndpointUrl } from "../lib/groupPath"
import { splitRanges } from "../lib/policyPayload"
import { t } from "../lib/i18n.js"

const endpointUrl = id => `/api/management/endpoints/${id}`
const rangesLabel = value => { const count = splitRanges(value).length; return count ? t(`${count} ${count === 1 ? "range" : "ranges"}`, `${count} dải`) : t("not set", "chưa đặt") }

function EnabledSwitch({ endpoint, onSaved }) {
  const { toast } = useToast()
  const { save, busy } = useSave()
  const toggle = async () => {
    const result = await save(async () => {
      await send(endpointUrl(endpoint.id), "PUT", buildFullPayload(endpoint, { isEnabled: !endpoint.isEnabled }))
      onSaved({ isEnabled: !endpoint.isEnabled })
    })
    if (result.ok) toast({ title: endpoint.isEnabled ? t(`Disabled endpoint ${endpoint.name}`, `Đã tắt endpoint ${endpoint.name}`) : t(`Enabled endpoint ${endpoint.name}`, `Đã bật endpoint ${endpoint.name}`), variant: "success" })
    else if (result.error) toast({ title: result.error, variant: "destructive" })
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-2">
      <span className="text-label font-semibold">{busy ? t("Saving…", "Đang lưu…") : endpoint.isEnabled ? t("On", "Bật") : t("Off", "Tắt")}</span>
      <Switch checked={endpoint.isEnabled} busy={busy} onChange={toggle} label={t(`Enable endpoint ${endpoint.name}`, `Bật endpoint ${endpoint.name}`)} />
    </span>
  )
}

function EndpointCard({ endpoint, group, onCopy, onOpen, onAccess, onSaved }) {
  const url = publicEndpointUrl(window.location.origin, group?.path, endpoint.pathPattern)
  const groupOff = group && !group.isEnabled
  const summary = accessSummary(endpoint)
  const lockButton = summary.state === "open" ? t("API lock", "Khóa API") : t("Edit lock list", "Sửa danh sách khóa")
  const policyButtons = [
    ["allow", Shield, `Allow IPs: ${rangesLabel(endpoint.allowedIpRanges)}`],
    ["block", Ban, `Block IPs: ${rangesLabel(endpoint.blockedIpRanges)}`],
    ["rate", Gauge, t(`Rate limit: ${endpoint.rateLimitPerMinute ? `${formatNumber(endpoint.rateLimitPerMinute)}/min` : "not set"}`, `Rate limit: ${endpoint.rateLimitPerMinute ? `${formatNumber(endpoint.rateLimitPerMinute)}/phút` : "chưa đặt"}`)],
  ]
  return (
    <Card as="li" className="grid gap-4 p-5 max-lg:p-4">
      <div className="flex items-start justify-between gap-4 lg:border-b lg:pb-4">
        <div className="grid min-w-0 gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <h2 className="text-heading font-semibold [overflow-wrap:anywhere]">{endpoint.name}</h2>
            <Chip className="text-foreground">{group?.name ?? t("Unknown group", "Không rõ group")}</Chip>
            {groupOff && <Chip tone="neutral" icon={Ban}>{t("Group is off", "Group đang tắt")}</Chip>}
          </div>
          <div className="max-lg:hidden"><Address endpoint={endpoint} group={group} url={url} onCopy={onCopy} /></div>
          {groupOff && <p className="text-label text-muted-foreground">{t("The group is off, so this endpoint cannot be called.", "Group đang tắt nên endpoint này chưa gọi được.")}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <EnabledSwitch endpoint={endpoint} onSaved={onSaved} />
          <div className="flex gap-3 max-lg:hidden"><EditButtons endpoint={endpoint} onOpen={onOpen} /></div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 max-lg:grid max-lg:w-full">
          <AccessChip summary={summary} className="max-lg:min-h-10" />
          <Button id={`lock-${endpoint.id}`} size="sm" icon={Lock} onClick={onAccess} aria-label={`${lockButton}: ${endpoint.name}`}>{lockButton}</Button>
        </div>
        <div className="w-full lg:hidden"><Address endpoint={endpoint} group={group} url={url} onCopy={onCopy} /></div>
        <div className="flex flex-wrap items-center gap-2 max-lg:grid max-lg:w-full">
          {policyButtons.map(([key, Icon, label]) => (
            <Button key={key} variant="outline" size="xs" onClick={() => onOpen(key)} aria-label={`${label}, endpoint ${endpoint.name}`} className="max-lg:justify-start max-lg:text-label">
              <Icon size={16} aria-hidden="true" className="lg:hidden" />{label}
            </Button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:hidden"><EditButtons endpoint={endpoint} onOpen={onOpen} /></div>
    </Card>
  )
}

function EditButtons({ endpoint, onOpen }) {
  return <>
    <Button variant="outline" size="sm" icon={Pencil} onClick={() => onOpen("edit")} aria-label={t(`Edit endpoint ${endpoint.name}`, `Sửa endpoint ${endpoint.name}`)}>{t("Edit", "Sửa")}</Button>
    <Button variant="outlineDanger" size="sm" icon={Trash2} onClick={() => onOpen("delete")} aria-label={t(`Delete endpoint ${endpoint.name}`, `Xóa endpoint ${endpoint.name}`)}>{t("Delete", "Xóa")}</Button>
  </>
}

function Address({ endpoint, group, url, onCopy }) {
  return (
    <div className="grid gap-1.5 max-lg:gap-2 max-lg:rounded-control max-lg:bg-background max-lg:p-3">
      <div className="flex flex-wrap items-center gap-2 max-lg:grid">
        <span className="text-note text-muted-foreground lg:hidden">{t("Public URL", "URL công khai")}</span>
        <code className="min-w-0 text-label [overflow-wrap:anywhere]">{url}</code>
        <Button variant="outline" size="xs" icon={Copy} onClick={() => onCopy(url)} aria-label={t(`Copy URL of ${endpoint.name}`, `Copy URL của ${endpoint.name}`)} className="justify-self-start lg:min-h-7">Copy URL</Button>
        <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-muted-foreground max-lg:hidden" />
        <span className="text-note text-muted-foreground lg:sr-only">{t("Forwards to", "Chuyển đến")}</span>
        <code className="min-w-0 text-label text-muted-foreground [overflow-wrap:anywhere]">{endpoint.destination}</code>
      </div>
      <p className="text-note text-muted-foreground [overflow-wrap:anywhere]">
        {t("Path pattern: ", "Mẫu đường dẫn: ")}<code>{endpoint.pathPattern}</code> <span aria-hidden="true">·</span>{t(" Removed prefix: ", " Tiền tố bỏ đi: ")}<code>{endpoint.removePrefix || groupPrefix(group?.path)}</code>
      </p>
    </div>
  )
}

const LOCK_FILTERS = {
  all: () => true,
  open: endpoint => !endpoint.restrictToApiRules,
  locked: endpoint => endpoint.restrictToApiRules,
}

export default function EndpointsTab({ access, onAccess }) {
  const { toast } = useToast()
  const [search, setSearch] = useState("")
  const [groupId, setGroupId] = useState("all")
  const [lock, setLock] = useState("all")
  // { kind: "create" | "edit" | "delete" | "allow" | "block" | "rate", endpoint }
  const [modal, setModal] = useState(null)
  const [returnTo, setReturnTo] = useState(null)
  const { data: groups, loading: groupsLoading, error: groupsError, refetch: refetchGroups } = useFetchWithRefetch("/api/management/groups", 5000)
  const { data, loading, error, refetch, setData } = useFetchWithRefetch("/api/management/endpoints", 5000)

  // Coming back from the lock page: continue from the button that opened it.
  useEffect(() => {
    if (access || !returnTo) return
    document.getElementById(`lock-${returnTo}`)?.focus()
    setReturnTo(null)
  }, [access, returnTo])

  const groupList = groups ?? []
  const groupOf = endpoint => groupList.find(group => group.id === endpoint.groupId)
  const change = (id, changes) => {
    setData(old => old?.map(item => item.id === id ? { ...item, ...(typeof changes === "function" ? changes(item) : changes) } : item))
    refetch()
  }

  if (access) {
    const endpoint = data?.find(item => item.id === access.id)
    const back = () => { setReturnTo(access.id); onAccess(null) }
    if (!endpoint) {
      if (loading) return <Loading label={t("Loading API list…", "Đang tải danh sách API…")} />
      if (!data) return <LoadError title={t("Could not load the API list", "Không tải được danh sách API")} onRetry={refetch} />
      return <Empty icon={SearchX} title={t("This endpoint no longer exists", "Endpoint này không còn tồn tại")} description={t("It may have just been deleted elsewhere.", "Có thể nó vừa bị xóa ở nơi khác.")} action={<Button variant="outline" onClick={back}>{t("Back to Endpoints", "Quay lại Endpoints")}</Button>} />
    }
    return <ApiAccessPage endpoint={endpoint} group={groupOf(endpoint)} stale={!!error} onRetry={refetch} onBack={back} onChange={changes => change(endpoint.id, changes)} />
  }

  const copy = async url => {
    try {
      await navigator.clipboard.writeText(url)
      toast({ title: t("URL copied", "Đã copy URL"), description: url.includes("{") ? t("Replace the path parameters before calling it.", "Thay tham số đường dẫn trước khi gọi.") : undefined, variant: "success" })
    } catch {
      toast({ title: t("Could not copy. Select the URL and copy it manually.", "Không copy được. Hãy chọn URL rồi copy thủ công."), variant: "destructive" })
    }
  }

  const term = search.trim().toLowerCase()
  const shown = (data ?? []).filter(endpoint =>
    (groupId === "all" || endpoint.groupId === groupId) && LOCK_FILTERS[lock](endpoint)
    && `${endpoint.name} ${endpoint.pathPattern} ${publicEndpointUrl(window.location.origin, groupOf(endpoint)?.path, endpoint.pathPattern)} ${endpoint.destination}`.toLowerCase().includes(term))
  const lockedCount = shown.filter(endpoint => endpoint.restrictToApiRules).length
  const noGroups = !!groups && !groupList.length
  const canCreate = groupList.length > 0 && !groupsError
  const clearFilters = () => { setSearch(""); setGroupId("all"); setLock("all") }

  const target = modal?.endpoint
  const close = () => setModal(null)
  const saved = () => { close(); refetch() }
  const savePolicy = key => async value => {
    await send(endpointUrl(target.id), "PUT", { [key]: value })
    change(target.id, { [key]: value || null })
  }

  return (
    <div className="grid gap-4">
      <Card className="grid items-end gap-4 p-4 max-lg:grid-cols-2 max-lg:gap-3 lg:grid-cols-[1fr_12rem_12rem_auto]">
        <Field label={t("Search endpoints", "Tìm endpoint")} className="max-lg:col-span-2">
          {field => <SearchInput {...field} value={search} onChange={event => setSearch(event.target.value)} placeholder={t("Name, path or destination", "Tên, đường dẫn hoặc đích")} />}
        </Field>
        <Field label="Group">
          {field => (
            <Select {...field} value={groupId} onChange={event => setGroupId(event.target.value)}>
              <option value="all">{t("All groups", "Tất cả group")}</option>
              {groupList.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t("API lock", "Khóa API")}>
          {field => (
            <Select {...field} value={lock} onChange={event => setLock(event.target.value)}>
              <option value="all">{t("All statuses", "Tất cả trạng thái")}</option>
              <option value="locked">{t("Locked", "Đang khóa")}</option>
              <option value="open">{t("All open", "Đang mở tất cả")}</option>
            </Select>
          )}
        </Field>
        <Button id="add-endpoint" icon={Plus} disabled={!canCreate} onClick={() => setModal({ kind: "create" })} className="max-lg:col-span-2">{t("Add endpoint", "Thêm endpoint")}</Button>
      </Card>

      {error && data && <StaleNotice onRetry={refetch} />}
      {!error && groupsError && <StaleNotice onRetry={refetchGroups} />}

      {!data && loading && <Loading label={t("Loading endpoints…", "Đang tải endpoint…")} />}
      {!data && !loading && <LoadError title={t("Could not load endpoints", "Không tải được danh sách endpoint")} onRetry={refetch} />}
      {data && data.length > 0 && <p role="status" className="text-label text-muted-foreground">{shown.length} {t(shown.length === 1 ? "endpoint" : "endpoints", "endpoint")} · {lockedCount}{t(" locked to a list", " đang khóa theo danh sách")}</p>}
      {data?.length === 0 && !groupsLoading && (noGroups
        ? <Empty icon={FolderPlus} title={t("No groups yet", "Chưa có group nào")} description={t("Create a group first, then add endpoints to it.", "Tạo group trước, rồi thêm endpoint vào group đó.")} />
        : <Empty icon={Server} title={t("No endpoints yet", "Chưa có endpoint nào")} description={t("Add an endpoint to expose a service through Gateway.", "Thêm endpoint để đưa một dịch vụ ra ngoài qua Gateway.")} action={<Button icon={Plus} disabled={!canCreate} onClick={() => setModal({ kind: "create" })}>{t("Add endpoint", "Thêm endpoint")}</Button>} />)}
      {data?.length > 0 && !shown.length && <Empty icon={SearchX} title={t("No endpoints match the filters", "Không có endpoint nào khớp bộ lọc")} description={t("Try a different search or filter.", "Thử thay đổi từ khóa hoặc bộ lọc tìm kiếm của bạn.")} action={<Button variant="outline" onClick={clearFilters}>{t("Clear filters", "Xóa bộ lọc")}</Button>} />}

      {shown.length > 0 && (
        <ul className="grid gap-4">
          {shown.map(endpoint => (
            <EndpointCard key={endpoint.id} endpoint={endpoint} group={groupOf(endpoint)} onCopy={copy}
              onOpen={kind => setModal({ kind, endpoint })} onAccess={() => onAccess({ id: endpoint.id, name: endpoint.name })} onSaved={changes => change(endpoint.id, changes)} />
          ))}
        </ul>
      )}

      {modal?.kind === "create" && <EndpointModal groups={groupList} defaultGroupId={groupId === "all" ? groupList[0]?.id : groupId} onClose={close} onSaved={saved} />}
      {modal?.kind === "edit" && <EndpointModal initial={target} groups={groupList} onClose={close} onSaved={saved} />}
      {modal?.kind === "delete" && <DeleteEndpointModal endpoint={target} onClose={close} onDeleted={() => { saved(); requestAnimationFrame(() => document.getElementById("add-endpoint")?.focus()) }} />}
      {modal?.kind === "rate" && <RateLimitModal name={target.name} value={target.rateLimitPerMinute} onSave={savePolicy("rateLimitPerMinute")} onClose={close} />}
      {modal?.kind === "allow" && <IpRangesModal kind="Allow" name={target.name} value={target.allowedIpRanges} label={t("IP ranges, separated by commas or new lines", "Dải IP, cách nhau bằng dấu phẩy hoặc xuống dòng")}
        description={t("Only listed IPs can call this endpoint. Group rules also apply.", "Chỉ các IP trong danh sách được gọi endpoint này, cộng thêm quy tắc của group.")} onSave={savePolicy("allowedIpRanges")} onClose={close} />}
      {modal?.kind === "block" && <IpRangesModal kind="Block" name={target.name} value={target.blockedIpRanges} label={t("IP ranges, separated by commas or new lines", "Dải IP, cách nhau bằng dấu phẩy hoặc xuống dòng")}
        description={t("Listed IPs are rejected. Group rules also apply.", "IP trong danh sách bị từ chối, cộng thêm quy tắc của group.")} onSave={savePolicy("blockedIpRanges")} onClose={close} />}
    </div>
  )
}
