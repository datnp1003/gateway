import { ArrowDown, ArrowRight, RefreshCw, Server, Split, TriangleAlert } from "lucide-react"
import { Button } from "./ui/Button"
import { AccessChip, Chip } from "./ui/Chip"
import { Card, Empty, LoadError, Loading, StaleNotice } from "./ui/States"
import { useFetchWithRefetch } from "../hooks/useFetch"
import { accessSummary } from "../lib/apiAccess"
import { t } from "../lib/i18n.js"

function forwardedPath(route) {
  const prefix = route.removePrefix
  const path = route.path || "/"
  const matches = prefix && (path.toLowerCase() === prefix.toLowerCase() || path.toLowerCase().startsWith(`${prefix.toLowerCase()}/`))
  return matches ? path.slice(prefix.length) || "/" : path
}

function AddressBox({ label, children }) {
  return <div className="min-w-0 rounded-control bg-background p-3"><p className="text-note text-muted-foreground">{label}</p><code className="text-label [overflow-wrap:anywhere]">{children}</code></div>
}

function Mapping({ route, destination }) {
  return (
    <div className="grid items-center gap-3 max-lg:gap-1.5 lg:grid-cols-[1fr_auto_1fr]">
      <AddressBox label={t("Public address", "Địa chỉ công khai")}>{window.location.origin}{route.path}</AddressBox>
      <ArrowRight size={18} aria-hidden="true" className="text-muted-foreground max-lg:hidden" />
      <ArrowDown size={18} aria-hidden="true" className="justify-self-center text-muted-foreground lg:hidden" />
      <AddressBox label={t("Forwards to", "Chuyển đến")}>{destination.replace(/\/+$/, "")}{forwardedPath(route)}</AddressBox>
    </div>
  )
}

function RouteCard({ route, endpoint }) {
  const summary = endpoint && accessSummary(endpoint)
  if (summary) summary.label = summary.state === "open" ? t("All APIs open", "Mở tất cả API") : summary.open ? t(`Locked: ${summary.open} of ${summary.total} APIs open`, `Khóa: mở ${summary.open} trong ${summary.total} API`) : t("Locked: no APIs open", "Khóa: chưa mở API nào")
  return (
    <Card as="li" className="grid gap-4 p-5 max-lg:p-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex w-full items-center justify-between gap-2.5 lg:contents">
          <h2 className="text-heading font-semibold [overflow-wrap:anywhere]">{route.name}</h2>
          <Chip className="text-foreground">{route.group || t("Unknown group", "Không rõ group")}</Chip>
        </div>
        {summary && <AccessChip summary={summary} />}
        <span className="text-label text-muted-foreground lg:ml-auto">{route.destinations.length} {t(route.destinations.length === 1 ? "backend" : "backends", "backend")}</span>
      </div>
      {route.destinations.map(destination => <Mapping key={destination} route={route} destination={destination} />)}
      {!route.destinations.length && <p className="flex items-center gap-2 text-danger"><TriangleAlert size={18} aria-hidden="true" className="shrink-0" />{t("No backend is loaded for this route.", "Route này chưa có backend nào được nạp.")}</p>}
    </Card>
  )
}

export default function RoutesTab({ backend = false }) {
  const { data, error, loading, refetch } = useFetchWithRefetch("/api/management/route-mappings", 10000)
  // Route mappings do not carry the lock state; it is joined from the endpoints. The
  // chip is simply left out if that second request fails.
  const { data: endpoints, refetch: refetchEndpoints } = useFetchWithRefetch(backend ? null : "/api/management/endpoints", 10000)
  const refresh = () => { refetch(); refetchEndpoints() }
  const routes = data ?? []
  const targets = [...new Set(routes.flatMap(route => route.destinations))]

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-4 max-lg:grid max-lg:grid-cols-1 max-lg:gap-3">
        <p className="text-muted-foreground">{backend ? t("Each backend and the routes that forward to it.", "Mỗi backend và các route đang chuyển tiếp đến đó.") : t("Routes Gateway has loaded. Groups and endpoints that are off are not shown.", "Các route Gateway đang nạp. Group hoặc endpoint đang tắt không có ở đây.")}</p>
        <Button variant="outline" icon={RefreshCw} onClick={refresh}>{t("Refresh", "Làm mới")}</Button>
      </div>
      {error && data && <StaleNotice onRetry={refresh} />}
      {!data && loading && <Loading label={t("Loading routes…", "Đang tải route…")} />}
      {!data && !loading && <LoadError title={t("Could not load routes", "Không tải được danh sách route")} onRetry={refresh} />}
      {data && !routes.length && <Empty icon={Split} title={t("No routes are running", "Chưa có route nào đang chạy")} description={t("Turn on a group and an endpoint for a route to appear here.", "Bật group và endpoint để route xuất hiện ở đây.")} />}
      {!backend && routes.length > 0 && <ul className="grid gap-4">{routes.map(route => <RouteCard key={route.routeId} route={route} endpoint={endpoints?.find(endpoint => `route-${endpoint.id}` === route.routeId)} />)}</ul>}
      {backend && targets.map(address => (
        <Card key={address} className="grid gap-3 p-5 max-lg:p-4">
          <h2 className="flex items-center gap-2"><Server size={18} aria-hidden="true" className="shrink-0 text-muted-foreground" /><code className="text-label [overflow-wrap:anywhere]">{address}</code></h2>
          <ul className="grid gap-2">{routes.filter(route => route.destinations.includes(address)).map(route => <li key={route.routeId} className="text-label">{route.group ? `${route.group} · ` : ""}{route.name} <code className="text-muted-foreground [overflow-wrap:anywhere]">{window.location.origin}{route.path}</code></li>)}</ul>
        </Card>
      ))}
    </div>
  )
}
