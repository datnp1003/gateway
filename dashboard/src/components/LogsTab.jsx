import { useEffect, useMemo, useState } from "react"
import { ListFilter, RefreshCw, SearchX } from "lucide-react"
import { Button } from "./ui/Button"
import { Chip, MethodBadge } from "./ui/Chip"
import { Field, Input, Select } from "./ui/Field"
import { SearchInput } from "./ui/SearchInput"
import { Card, Empty, LoadError, Loading, StaleNotice } from "./ui/States"
import { useFetchWithRefetch } from "../hooks/useFetch"
import useWide from "../hooks/useWide"
import { formatDateTime, formatMs } from "../lib/format"
import { OUTCOMES } from "../lib/outcomes"
import { cn } from "../lib/utils"
import { t } from "../lib/i18n.js"

const periods = { "1h": 60 * 60 * 1000, "24h": 24 * 60 * 60 * 1000, "7d": 7 * 24 * 60 * 60 * 1000 }
const periodLabels = { "1h": t("1 hour", "1 giờ"), "24h": t("24 hours", "24 giờ"), "7d": t("7 days", "7 ngày") }
const emptyFilters = { search: "", status: "", outcome: "", failureOnly: false, period: "24h", limit: "25", groupId: "", endpointId: "" }
const windowFor = period => { const end = new Date(); return { from: new Date(end - periods[period]).toISOString(), to: end.toISOString() } }

function OutcomeChip({ outcome }) {
  const [label, tone, icon] = OUTCOMES[outcome] ?? [outcome, "neutral"]
  return <Chip tone={tone} icon={icon}>{label}</Chip>
}

const columns = [t("Time", "Thời gian"), t("Path", "Đường dẫn"), "Endpoint", t("Outcome", "Kết quả"), t("Caller IP", "IP gọi đến"), t("HTTP status", "Mã HTTP"), t("Latency", "Độ trễ")]

function EventTable({ items }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead className="bg-background text-label text-muted-foreground"><tr>{columns.map((label, index) => <th key={label} scope="col" className={cn("px-4 py-2.5 font-semibold whitespace-nowrap", index > 4 && "text-right")}>{label}</th>)}</tr></thead>
        <tbody>
          {items.map(event => (
            <tr key={event.id} className="border-t hover:bg-background">
              <td className="px-4 py-3 font-mono text-note whitespace-nowrap">{formatDateTime(event.occurredAt)}</td>
              <td className="min-w-56 px-4 py-3"><span className="flex items-start gap-2"><MethodBadge method={event.method} /><code className="text-label leading-6 [overflow-wrap:anywhere]">{event.requestPath}</code></span></td>
              <td className="px-4 py-3">{event.endpoint.name}<span className="block text-note text-muted-foreground">{event.group.name}</span></td>
              <td className="px-4 py-3 whitespace-nowrap"><OutcomeChip outcome={event.outcome} /></td>
              <td className="px-4 py-3 font-mono text-note whitespace-nowrap">{event.clientIp ?? "—"}</td>
              <td className="px-4 py-3 text-right font-mono text-label">{event.responseStatus ?? "—"}</td>
              <td className="px-4 py-3 text-right font-mono text-label whitespace-nowrap">{formatMs(event.durationMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function EventCards({ items }) {
  return (
    <ul className="grid gap-3">
      {items.map(event => (
        <Card as="li" key={event.id} className="grid gap-2.5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><OutcomeChip outcome={event.outcome} /><span className="rounded-md bg-secondary px-2 py-0.5 font-mono text-note font-medium"><span className="sr-only">{t("HTTP status ", "Mã HTTP ")}</span>{event.responseStatus ?? "—"}</span></div>
          <p className="flex items-start gap-2"><MethodBadge method={event.method} /><code className="min-w-0 text-label leading-6 [overflow-wrap:anywhere]">{event.requestPath}</code></p>
          <p className="text-label text-muted-foreground">{event.endpoint.name} · {event.group.name}</p>
          <p className="border-t pt-2.5 font-mono text-note text-muted-foreground [overflow-wrap:anywhere]">{formatDateTime(event.occurredAt)} · {event.clientIp ?? "—"} · {formatMs(event.durationMs)}</p>
        </Card>
      ))}
    </ul>
  )
}

function EventPage({ query, onNext, onPrevious, canGoBack }) {
  const { data, error, loading, refetch } = useFetchWithRefetch(query)
  const wide = useWide(1280)
  if (!data) return loading ? <Loading label={t("Loading calls…", "Đang tải lượt gọi…")} /> : <LoadError title={t("Could not load calls", "Không tải được danh sách lượt gọi")} onRetry={refetch} />
  const paging = <>
    <Button variant="outline" size="sm" disabled={!canGoBack} onClick={onPrevious}>{t("Previous page", "Trang trước")}</Button>
    <Button variant="outline" size="sm" disabled={!data.hasNext} onClick={() => onNext(data.nextCursor)}>{t("Next page", "Trang sau")}</Button>
  </>
  return (
    <div className="grid gap-4" aria-busy={loading}>
      {error && <StaleNotice onRetry={refetch} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-label font-semibold">{data.items.length}{t(` ${data.items.length === 1 ? "call" : "calls"} on this page`, " lượt gọi trong trang này")}</p>
        <div className="flex gap-2 max-lg:hidden">{paging}</div>
      </div>
      {!data.items.length ? <Empty icon={SearchX} title={t("No calls in this period", "Không có lượt gọi nào trong khoảng này")} description={t("Change the time range or remove some filters.", "Đổi khoảng thời gian hoặc bỏ bớt bộ lọc.")} />
        : wide ? <EventTable items={data.items} /> : <EventCards items={data.items} />}
      {(canGoBack || data.hasNext) && <div className="grid grid-cols-2 gap-3 lg:hidden">{paging}</div>}
      <p className="text-note text-muted-foreground">{t("Calls recorded late may appear on a later page. Rows you have seen are not repeated.", "Lượt gọi được ghi muộn có thể xuất hiện ở trang sau, không làm lặp lại dòng đã xem.")}</p>
    </div>
  )
}

export default function LogsTab({ navigation }) {
  const [filters, setFilters] = useState(emptyFilters)
  const [applied, setApplied] = useState(emptyFilters)
  const [window, setWindow] = useState(() => windowFor(emptyFilters.period))
  const [cursors, setCursors] = useState([null])
  const [cursorIndex, setCursorIndex] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const [statusError, setStatusError] = useState("")
  const configuration = useFetchWithRefetch("/api/management/operations/configuration")
  const endpoints = configuration.data?.flatMap(group => group.endpoints.map(endpoint => ({ ...endpoint, group }))) ?? []
  const reset = next => { setApplied(next); setWindow(windowFor(next.period)); setCursors([null]); setCursorIndex(0) }

  useEffect(() => {
    if (!navigation) return
    const { nonce: _, ...incoming } = navigation
    const next = { ...emptyFilters, ...incoming }
    setFilters(next)
    reset(next)
  }, [navigation])

  const query = useMemo(() => {
    const params = new URLSearchParams({ ...window, limit: applied.limit, failureOnly: String(applied.failureOnly) })
    ;["search", "status", "outcome", "groupId", "endpointId"].forEach(key => { if (applied[key]) params.set(key, applied[key]) })
    if (cursors[cursorIndex]) params.set("cursor", cursors[cursorIndex])
    return `/api/management/operations/events?${params}`
  }, [applied, cursorIndex, cursors, window])

  const bind = key => ({ value: filters[key], onChange: event => setFilters(current => ({ ...current, [key]: event.target.value })) })
  const next = cursor => { if (cursor) { setCursors(current => [...current.slice(0, cursorIndex + 1), cursor]); setCursorIndex(index => index + 1) } }
  const apply = event => {
    event.preventDefault()
    const status = filters.status.trim()
    const problem = status && !/^[1-5]\d\d$/.test(status) ? t("Enter a code from 100 to 599.", "Nhập mã từ 100 đến 599.") : ""
    setStatusError(problem)
    if (!problem) reset({ ...filters, status, search: filters.search.trim() })
  }
  // On small screens these stay folded; the count says what is set behind the fold.
  const extra = ["groupId", "endpointId", "outcome", "status"].filter(key => filters[key]).length
  const folded = expanded ? "" : "max-lg:hidden"

  return (
    <div className="grid gap-4">
      <Card as="form" noValidate onSubmit={apply} className="grid items-start gap-4 p-4 max-lg:gap-3 lg:grid-cols-4">
        <Field label={t("Path or endpoint", "Đường dẫn hoặc endpoint")}>{field => <SearchInput {...field} {...bind("search")} maxLength={200} placeholder={t("Path, endpoint name", "Đường dẫn, tên endpoint")} />}</Field>
        <Field label={t("Time range", "Khoảng thời gian")}>{field => <Select {...field} {...bind("period")}>{Object.entries(periodLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>}</Field>
        <Button variant="outline" icon={ListFilter} aria-expanded={expanded} onClick={() => setExpanded(value => !value)} className="lg:hidden">{expanded ? t("Fewer filters", "Ẩn bớt bộ lọc") : t(`More filters${extra ? ` (${extra} set)` : ""}`, `Thêm bộ lọc${extra ? ` (${extra} đang đặt)` : ""}`)}</Button>
        <Field label="Group" className={folded}>{field => <Select {...field} {...bind("groupId")}><option value="">{t("All groups", "Tất cả group")}</option>{configuration.data?.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</Select>}</Field>
        <Field label="Endpoint" className={folded}>{field => <Select {...field} {...bind("endpointId")}><option value="">{t("All endpoints", "Tất cả endpoint")}</option>{endpoints.map(endpoint => <option key={endpoint.id} value={endpoint.id}>{endpoint.group.name} / {endpoint.name}</option>)}</Select>}</Field>
        <Field label={t("Outcome", "Kết quả")} className={folded}>{field => <Select {...field} {...bind("outcome")}><option value="">{t("All outcomes", "Tất cả kết quả")}</option>{Object.entries(OUTCOMES).map(([value, [label]]) => <option key={value} value={value}>{label}</option>)}</Select>}</Field>
        <Field label={t("HTTP status", "Mã HTTP")} className={folded} error={statusError}>{field => <Input {...field} {...bind("status")} inputMode="numeric" maxLength={3} placeholder={t("Any", "Bất kỳ")} />}</Field>
        <Field label={t("Rows per page", "Số dòng mỗi trang")} className={folded}>{field => <Select {...field} {...bind("limit")}>{[25, 50, 100].map(count => <option key={count}>{count}</option>)}</Select>}</Field>
        <label className="flex min-h-10 items-center gap-2.5 max-lg:min-h-11 lg:mt-6">
          <input type="checkbox" className="size-4.5 accent-primary" checked={filters.failureOnly} onChange={event => setFilters(current => ({ ...current, failureOnly: event.target.checked }))} />{t("Failed calls only", "Chỉ lượt gọi lỗi")}
        </label>
        <div className="flex justify-end gap-3 max-lg:grid max-lg:grid-cols-2 lg:col-span-4">
          <Button variant="outline" icon={RefreshCw} onClick={() => reset(applied)}>{t("Refresh", "Làm mới")}</Button>
          <Button type="submit" className="max-lg:px-2">{t("Apply filters", "Áp dụng bộ lọc")}</Button>
        </div>
      </Card>
      <p className="text-note text-muted-foreground">{t("Paths exclude the query string. Sensitive values are masked.", "Đường dẫn không kèm query string. Giá trị nhạy cảm đã được che.")}</p>
      <EventPage key={query} query={query} canGoBack={cursorIndex > 0} onPrevious={() => setCursorIndex(index => index - 1)} onNext={next} />
    </div>
  )
}
