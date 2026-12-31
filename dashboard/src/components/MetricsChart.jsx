import { useEffect, useRef, useState } from "react"
import { Card } from "./ui/States"
import { formatDateTime } from "../lib/format"
import { locale, t } from "../lib/i18n.js"

const clock = ms => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms))
const dayAndClock = ms => new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms))
const timestamp = sample => sample.from ?? sample.timestamp

// ponytail: native SVG for the existing bounded history; use a chart library only for interactive zoom.
// `domain` ({start,end} in epoch ms) fixes the x-axis to explicit bounds: the overview passes the browser-local
// calendar day, so points sit against the whole day and not between the first and last observed bucket.
export default function MetricsChart({ title, samples, series, unit, domain }) {
  const container = useRef(null)
  const [width, setWidth] = useState(440)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(220, entry.contentRect.width)))
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [])
  const digits = unit === "s" ? 3 : 1
  const show = value => value.toLocaleString(locale, { maximumFractionDigits: digits })
  const left = width < 400 ? 58 : 72
  const right = width - 12
  const points = (samples ?? []).filter(sample => Number.isFinite(Date.parse(timestamp(sample))))
  const values = points.flatMap(point => series.map(([key]) => point[key]).filter(Number.isFinite))
  const start = domain ? domain.start : points.length ? Date.parse(timestamp(points[0])) : 0
  const end = domain ? domain.end : points.length ? Date.parse(timestamp(points.at(-1))) : 0
  const max = Math.max(unit === "s" ? 0.001 : 1, ...values)
  const xAt = ms => left + (end === start ? (right - left) / 2 : (ms - start) / (end - start) * (right - left))
  const x = point => xAt(Date.parse(timestamp(point)))
  const y = value => 168 - value / max * 140
  // The closing midnight reads 24:00, so both ends of the day are not labelled 00:00.
  const ticks = domain
    ? [0, .25, .5, .75, 1].map(f => start + f * (end - start)).map((ms, index) => [ms, index === 4 && clock(ms) === "00:00" ? "24:00" : clock(ms)])
    : [[start, dayAndClock(start)], [end, dayAndClock(end)]]

  return (
    <Card className="p-5 max-lg:p-4">
      <h2 className="mb-3 text-heading font-semibold">{title}</h2>
      <div ref={container}>
        {!domain && !values.length ? <p className="flex h-48 items-center text-muted-foreground">{t("No calls in this period yet.", "Chưa có lượt gọi nào trong khoảng này.")}</p> : (
          <svg viewBox={`0 0 ${width} 212`} role="img" aria-label={t(`${title}: ${points.length} time points, in the browser's time zone`, `${title}: ${points.length} mốc thời gian, theo giờ của trình duyệt`)} className="h-53 w-full">
            {[0, 0.5, 1].map(f => (
              <g key={f}>
                <line x1={left} x2={right} y1={y(max * f)} y2={y(max * f)} strokeDasharray={f ? "4 4" : undefined} className="stroke-border" />
                <text x={left - 10} y={y(max * f) + 4} textAnchor="end" className="fill-muted-foreground" fontSize="12">{show(max * f)}{unit ? ` ${unit}` : ""}</text>
              </g>
            ))}
            {series.map(([key, label, color, seriesUnit]) => {
              const line = points.filter(point => Number.isFinite(point[key]))
              return (
                <g key={key}>
                  {line.length > 1 && <polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" points={line.map(point => `${x(point)},${y(point[key])}`).join(" ")} />}
                  {line.map((point, index) => (
                    <circle key={index} cx={x(point)} cy={y(point[key])} r="2.5" fill={color}>
                      <title>{`${formatDateTime(timestamp(point))} · ${label}: ${show(point[key])}${seriesUnit ?? unit ? ` ${seriesUnit ?? unit}` : ""}`}</title>
                    </circle>
                  ))}
                </g>
              )
            })}
            {ticks.map(([ms, label], index) => <text key={index} x={xAt(ms)} y="196" textAnchor={index === 0 ? "start" : index === ticks.length - 1 ? "end" : "middle"} className="fill-muted-foreground" fontSize="12">{label}</text>)}
          </svg>
        )}
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-label text-muted-foreground">
          {series.map(([key, label, color]) => <li key={key} className="flex items-center gap-2"><span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: color }} />{label}</li>)}
        </ul>
      </div>
    </Card>
  )
}
