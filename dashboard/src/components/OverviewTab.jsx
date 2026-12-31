import { Activity, CircleAlert, Clock3, Network, RefreshCw } from "lucide-react"
import MetricsChart from "./MetricsChart"
import Sparkline from "./Sparkline"
import { Button } from "./ui/Button"
import { Chip, MethodBadge } from "./ui/Chip"
import { Card, LoadError, Loading, StaleNotice } from "./ui/States"
import { useFetchWithRefetch } from "../hooks/useFetch"
import useWide from "../hooks/useWide"
import { formatNumber, formatPercent, formatRate, formatSeconds } from "../lib/format"
import { OUTCOMES } from "../lib/outcomes"
import { cn } from "../lib/utils"
import { t } from "../lib/i18n.js"

const LINK = "text-left text-primary underline underline-offset-4 hover:text-primary-hover [overflow-wrap:anywhere] max-lg:min-h-11"
const errorRate = minute => minute.attempts ? minute.failedRequests * 100 / minute.attempts : 0
const resultTone = endpoint => endpoint.latestOutcome === "network_failure" || endpoint.latestOutcome === "gateway_failure" || endpoint.latestResponseStatus >= 500 ? "danger"
  : endpoint.latestResponseStatus >= 400 || endpoint.latestOutcome === "gateway_rejected" ? "warning" : "success"
const resultLabel = endpoint => endpoint.latestResponseStatus == null ? OUTCOMES[endpoint.latestOutcome]?.[0] ?? endpoint.latestOutcome : `HTTP ${endpoint.latestResponseStatus}`
const DOTS = { success: "bg-success", warning: "bg-warning", danger: "bg-danger" }
const Dot = ({ tone }) => <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", DOTS[tone])} />

function MetricCard({ icon: Icon, label, shortLabel, value, children, tooltip }) {
  return (
    <Card className="p-5 max-lg:p-4" title={tooltip}>
      <h2 className="flex items-center gap-2 text-label font-semibold text-muted-foreground">
        <Icon size={18} aria-hidden="true" className="shrink-0 max-lg:hidden" /><span className="max-lg:hidden">{label}</span><span className="lg:hidden">{shortLabel}</span>
      </h2>
      <p data-metric className="my-2 text-[28px] leading-9 font-semibold tracking-tight max-lg:text-2xl">{value}</p>
      <div className="text-note text-muted-foreground">{children}</div>
    </Card>
  )
}

function ErrorTrend({ current, previous }) {
  if (!current || !previous) return t("In the last minute", "Trong phút gần nhất")
  const change = errorRate(current) - errorRate(previous)
  const amount = formatNumber(Math.abs(change), 2)
  const suffix = <span className="max-lg:hidden">{t(" vs previous minute", " so với phút trước")}</span>
  if (amount === formatNumber(0, 2)) return t("Same as previous minute", "Bằng phút trước")
  return <span className={change > 0 ? "text-danger" : "text-success"}><span aria-hidden="true">{change > 0 ? "▲" : "▼"}</span><span className="sr-only">{change > 0 ? t("Up", "Tăng") : t("Down", "Giảm")}</span> {amount}{t(" pts", " điểm")}{suffix}</span>
}

function GroupRow({ group, domain, onOpen }) {
  const success = group.measuredSuccessPercent == null ? null : t(`${formatPercent(group.measuredSuccessPercent)} success`, `${formatPercent(group.measuredSuccessPercent)} thành công`)
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-t py-3 first:border-0 lg:grid-cols-[minmax(0,1fr)_72px_132px]">
      <div className="min-w-0">
        <button type="button" className={cn(LINK, "font-semibold")} onClick={onOpen}>{group.groupName}</button>
        <p className="text-note text-muted-foreground max-lg:hidden">{formatNumber(group.observedEndpoints)} endpoint</p>
      </div>
      <div className="max-lg:order-last max-lg:col-span-2"><Sparkline buckets={group.hourly} domain={domain} label={group.groupName} /></div>
      <div className="text-right">
        <p className="text-label font-semibold">{formatRate(group.requestsPerMinute)}{t(" calls/min", " lượt/phút")}</p>
        <p className={cn("text-note max-lg:hidden", !success ? "text-muted-foreground" : group.measuredSuccessPercent < 95 ? "text-danger" : "text-success")}>{success ?? t("No data yet", "Chưa có số liệu")}</p>
      </div>
      <p className="order-last col-span-2 text-note text-muted-foreground lg:hidden">{formatNumber(group.observedEndpoints)} {t(group.observedEndpoints === 1 ? "endpoint" : "endpoints", "endpoint")} · {success ?? t("No data yet", "Chưa có số liệu")}</p>
    </li>
  )
}

function RecentEndpoints({ endpoints, onOpenLogs }) {
  const wide = useWide()
  const keyOf = endpoint => `${endpoint.endpointId}:${endpoint.method}:${endpoint.path}`
  const link = endpoint => <button type="button" className={cn(LINK, "min-w-0 font-mono text-label")} onClick={() => onOpenLogs({ endpointId: endpoint.endpointId, search: endpoint.path })}>{endpoint.path}</button>

  if (!wide) return (
    <ul>{endpoints.map(endpoint => (
      <li key={keyOf(endpoint)} className="grid gap-2 border-t py-3 first:border-0">
        <div className="flex items-center gap-2"><MethodBadge method={endpoint.method} />{link(endpoint)}</div>
        <p className="flex items-center gap-2 text-note text-muted-foreground"><Dot tone={resultTone(endpoint)} />{resultLabel(endpoint)} · {formatSeconds(endpoint.averageLatencyMs)} · {formatNumber(endpoint.attempts)}{t(` ${endpoint.attempts === 1 ? "call" : "calls"}`, " lượt")}</p>
      </li>
    ))}</ul>
  )
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead className="text-label text-muted-foreground"><tr>
          {[t("Latest outcome", "Kết quả mới nhất"), "Method", t("Path", "Đường dẫn")].map(label => <th key={label} scope="col" className="py-2 pr-4 font-semibold">{label}</th>)}
          {[t("Average latency", "Độ trễ trung bình"), t("Calls", "Lượt gọi")].map(label => <th key={label} scope="col" className="py-2 pl-4 text-right font-semibold whitespace-nowrap">{label}</th>)}
        </tr></thead>
        <tbody>{endpoints.map(endpoint => (
          <tr key={keyOf(endpoint)} className="border-t">
            <td className="py-3 pr-4 whitespace-nowrap"><span className="flex items-center gap-2.5"><Dot tone={resultTone(endpoint)} /><Chip tone={resultTone(endpoint)}>{resultLabel(endpoint)}</Chip></span></td>
            <td className="py-3 pr-4"><MethodBadge method={endpoint.method} /></td>
            <td className="py-3 pr-4">{link(endpoint)}</td>
            <td className="py-3 pl-4 text-right whitespace-nowrap">{formatSeconds(endpoint.averageLatencyMs)}</td>
            <td className="py-3 pl-4 text-right font-semibold">{formatNumber(endpoint.attempts)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

export default function OverviewTab({ onOpenLogs }) {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const { data, loading, error, refetch } = useFetchWithRefetch(`/api/management/operations/overview?timezone=${encodeURIComponent(timezone)}`, 10000)
  const { currentMinute: current, previousMinute: previous, today, yesterday } = data?.requests ?? {}
  // The server resolves each local midnight independently, including across DST.
  const trafficWindow = data?.windows?.traffic
  const trafficDomain = trafficWindow
    ? { start: Date.parse(trafficWindow.from), end: Date.parse(trafficWindow.to) }
    : (() => { const s = new Date(); s.setHours(0, 0, 0, 0); const e = new Date(s); e.setDate(e.getDate() + 1); return { start: +s, end: +e } })()
  // Fixed 1h UTC domain for the per-group sparklines, from the API's advertised groupsHourly window; falls back to now-1h→now.
  const groupsWindow = data?.windows?.groupsHourly
  const groupsDomain = groupsWindow
    ? { start: Date.parse(groupsWindow.from), end: Date.parse(groupsWindow.to) }
    : { start: Date.now() - 3600000, end: Date.now() }

  return (
    <div className="grid gap-4 lg:gap-5">
      <div className="flex items-center justify-between gap-4 max-lg:grid max-lg:grid-cols-1 max-lg:gap-3">
        <p className="text-muted-foreground">{t("Calls through Gateway · time zone ", "Số liệu các lượt gọi qua Gateway · múi giờ ")}{timezone}</p>
        <Button variant="outline" icon={RefreshCw} onClick={refetch}>{t("Refresh", "Làm mới")}</Button>
      </div>
      {error && data && <StaleNotice onRetry={refetch} />}
      {!data && loading && <Loading label={t("Loading metrics…", "Đang tải số liệu…")} />}
      {!data && !loading && <LoadError title={t("Could not load metrics", "Không tải được số liệu")} onRetry={refetch} />}
      {data && <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <MetricCard icon={Network} label={t("Unique IPs today", "IP khác nhau hôm nay")} shortLabel={t("IPs today", "IP hôm nay")} value={formatNumber(today?.uniqueClients)} tooltip={t("Counts only calls with a recorded IP. Older calls without one are not included.", "Chỉ tính các lượt gọi có ghi nhận IP; lượt gọi cũ không rõ IP không được tính.")}>{t("Yesterday: ", "Hôm qua: ")}{formatNumber(yesterday?.uniqueClients)}</MetricCard>
          <MetricCard icon={Activity} label={t("Total calls today", "Tổng lượt gọi hôm nay")} shortLabel={t("Calls today", "Lượt gọi hôm nay")} value={formatNumber(today?.attempts)}>{t("Yesterday: ", "Hôm qua: ")}{formatNumber(yesterday?.attempts)}</MetricCard>
          <MetricCard icon={CircleAlert} label={t("Error rate", "Tỷ lệ lỗi")} shortLabel={t("Error rate", "Tỷ lệ lỗi")} value={current ? formatPercent(errorRate(current)) : formatPercent(null)}><ErrorTrend current={current} previous={previous} /></MetricCard>
          <MetricCard icon={Clock3} label={t("Average latency", "Độ trễ trung bình")} shortLabel={t("Latency", "Độ trễ")} value={formatSeconds(current?.averageLatencyMs)}><span className="max-lg:hidden">{t("Based on completed calls", "Tính trên lượt gọi đã hoàn tất")}</span><span className="lg:hidden">{t("Average", "Trung bình")}</span></MetricCard>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.42fr)_minmax(0,1fr)]">
          <MetricsChart title={t("Traffic today", "Lưu lượng hôm nay")} samples={data.traffic} series={[["attempts", t("Calls", "Lượt gọi"), "var(--color-primary)"], ["uniqueClients", t("Unique IPs", "IP khác nhau"), "var(--color-success)"]]} unit="" domain={trafficDomain} />
          <Card className="p-5 max-lg:p-4">
            <h2 className="mb-1 text-heading font-semibold">{t("Groups in the last hour", "Groups trong 1 giờ qua")}</h2>
            {data.groups?.length ? <ul>{data.groups.map(group => <GroupRow key={group.groupId} group={group} domain={groupsDomain} onOpen={() => onOpenLogs({ groupId: group.groupId })} />)}</ul>
              : <p className="py-3 text-muted-foreground">{t("No groups were called in the last hour.", "Chưa có group nào được gọi trong 1 giờ qua.")}</p>}
          </Card>
        </div>

        <Card className="p-5 max-lg:p-4">
          <h2 className="mb-2 text-heading font-semibold">{t("Endpoints called in the last 5 minutes", "Endpoint được gọi trong 5 phút qua")}</h2>
          {data.recentEndpoints?.length ? <RecentEndpoints endpoints={data.recentEndpoints} onOpenLogs={onOpenLogs} />
            : <p className="py-3 text-muted-foreground">{t("No endpoints were called in the last 5 minutes.", "Chưa có endpoint nào được gọi trong 5 phút qua.")}</p>}
        </Card>
      </>}
    </div>
  )
}
