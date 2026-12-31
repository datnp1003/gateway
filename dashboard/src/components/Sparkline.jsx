import { formatNumber } from "../lib/format"
import { t } from "../lib/i18n.js"

// ponytail: compact native-SVG sparkline for the fixed 1h minute-bucket window; no chart dep, no ResizeObserver.
// `domain` ({start,end} epoch ms) fixes the x-axis to the API's advertised groupsHourly window, so points sit on their real minute.
// Empty/zero-only series render an honest empty state — no fabricated points. viewBox scales to any panel width.
const W = 240, H = 36, PAD = 2
export default function Sparkline({ buckets, domain, label }) {
  const points = (buckets ?? []).filter(bucket => Number.isFinite(Date.parse(bucket.from)) && Number.isFinite(bucket.attempts))
  const max = Math.max(0, ...points.map(bucket => bucket.attempts))
  const observed = points.reduce((sum, bucket) => sum + bucket.attempts, 0)
  if (!observed) return <p className="text-note text-muted-foreground lg:sr-only">{t("No calls in the last hour", "Không có lượt gọi trong 1 giờ qua")}</p>
  const span = domain.end - domain.start || 1
  const x = bucket => PAD + (Date.parse(bucket.from) - domain.start) / span * (W - PAD * 2)
  const y = bucket => H - PAD - bucket.attempts / max * (H - PAD * 2)
  // A lone minute gets a short flat stroke: a line needs two points to be visible.
  const line = points.map(bucket => `${x(bucket)},${y(bucket)}`)
  if (points.length === 1) line.push(`${x(points[0]) + 3},${y(points[0])}`)
  const summary = t(`${label}: ${formatNumber(observed)} calls in the last hour, peak ${formatNumber(max)} per minute`, `${label}: ${formatNumber(observed)} lượt gọi trong 1 giờ qua, cao nhất ${formatNumber(max)} lượt mỗi phút`)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-8 w-full text-primary" role="img" aria-label={summary}>
      <title>{summary}</title>
      <polyline points={line.join(" ")} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
