import assert from "node:assert/strict"
import { createServer } from "vite"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
process.env.TZ = "UTC" // Deterministic UTC fixture; production labels use browser-local time.

// Focused tests for the calendar-day Traffic axis: fixed 00:00->00:00 bounds, x placement against those
// bounds (not first/last observed), boundary + intermediate tick labels, day rollover, and sparse/empty data.
const server = await createServer({ server: { middlewareMode: true }, appType: "custom" })
try {
  const { default: Chart } = await server.ssrLoadModule("/src/components/MetricsChart.jsx")
  const day = { start: Date.parse("2026-09-11T00:00:00Z"), end: Date.parse("2026-09-12T00:00:00Z") }
  const base = { title: "Traffic — Today (UTC)", series: [["attempts", "Requests", "blue"]], unit: "req", domain: day }
  const render = samples => renderToStaticMarkup(React.createElement(Chart, { ...base, samples }))

  const ticksOf = markup => [...markup.matchAll(/<text[^>]*>(\d\d:\d\d)<\/text>/g)].map(match => match[1])

  // A single 06:00 bucket sits at 1/4 of the axis (x = 72 + 0.25*(428-72) = 161), NOT centered/at the left edge.
  const one = render([{ from: "2026-09-11T06:00:00Z", attempts: 3 }])
  assert.match(one, /cx="161"/, "06:00 bucket placed against fixed day bounds")
  assert.doesNotMatch(one, /No calls in this period/, "fixed domain shows a partial day, not the empty message")

  // Two sparse buckets keep absolute placement (10:00 -> x=220.83.., 22:00 -> x=398.16..), independent of each other.
  const sparse = render([
    { from: "2026-09-11T10:00:00Z", attempts: 5 },
    { from: "2026-09-11T22:00:00Z", attempts: 5 },
  ])
  assert.match(sparse, /points="220\./, "first sparse point anchored to 10:00 of the day")
  assert.match(sparse, /398\./, "second sparse point anchored to 22:00 of the day")

  // Tick labels: the day runs from 00:00 to 24:00 with 06/12/18 between; the axis says whose clock it uses.
  assert.match(one, /in the browser(&#x27;|')s time zone/)
  assert.deepEqual(ticksOf(one), ["00:00", "06:00", "12:00", "18:00", "24:00"])

  // Empty day: still a full-bounds axis with both boundary labels, no fabricated points/polyline/counts.
  const empty = render([])
  assert.deepEqual(ticksOf(empty), ["00:00", "06:00", "12:00", "18:00", "24:00"])
  assert.doesNotMatch(empty, /polyline|<circle/, "no fabricated traffic on an empty day")

  // Day rollover: points are placed against the domain they are given (noon on 31/12 is the middle: 72 + 178 = 250).
  const nye = renderToStaticMarkup(React.createElement(Chart, { ...base, domain: { start: Date.parse("2026-12-31T00:00:00Z"), end: Date.parse("2027-01-01T00:00:00Z") }, samples: [{ from: "2026-12-31T12:00:00Z", attempts: 1 }] }))
  assert.match(nye, /cx="250"/)
  assert.match(nye, /31\/12\/2026 12:00:00/)
  assert.doesNotMatch(nye, /11\/09/)

  console.log("PASS: fixed calendar-day bounds, x placement, tick labels, rollover, sparse/empty data")
} finally {
  await server.close()
}
