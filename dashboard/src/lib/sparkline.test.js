import assert from "node:assert/strict"
import { createServer } from "vite"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"

const server = await createServer({ server: { middlewareMode: true }, appType: "custom" })
try {
  const { default: Sparkline } = await server.ssrLoadModule("/src/components/Sparkline.jsx")
  // 1h UTC domain (60 one-minute buckets); render is domain-anchored, not first/last-observed.
  const domain = { start: Date.parse("2026-01-01T00:00:00Z"), end: Date.parse("2026-01-01T01:00:00Z") }
  const render = buckets => renderToStaticMarkup(React.createElement(Sparkline, { buckets, domain, label: "orders" }))

  // Empty group → honest empty state, no SVG, no fabricated line.
  const empty = render([])
  assert.match(empty, /Không có lượt gọi trong 1 giờ qua/)
  assert.doesNotMatch(empty, /<svg|<polyline/)
  // All-zero buckets are also empty (no observed attempts): honest, not a flat fake line.
  assert.match(render([{ from: "2026-01-01T00:00:00Z", attempts: 0 }]), /Không có lượt gọi trong 1 giờ qua/)

  const markup = render([
    { from: "2026-01-01T00:00:00Z", attempts: 2 },
    { from: "2026-01-01T00:30:00Z", attempts: 4 },
  ])
  // Accessible label states totals, bucket count, window and peak; a <title> mirrors it.
  assert.match(markup, /aria-label="orders: 6 lượt gọi trong 1 giờ qua, cao nhất 4 lượt mỗi phút"/)
  assert.match(markup, /role="img"/)
  assert.match(markup, /<title>orders: 6 lượt gọi trong 1 giờ qua, cao nhất 4 lượt mỗi phút<\/title>/)
  // One line, coordinate-mapped by domain: starts at x=PAD, half the peak at mid height; the peak at 00:30 sits in the middle, at the top.
  assert.match(markup, /points="2,18 120,2"/)
  // A single minute still draws a visible stroke.
  assert.match(render([{ from: "2026-01-01T00:30:00Z", attempts: 4 }]), /points="120,2 123,2"/)
  // Mobile-safe: scales to container, no fixed pixel width that could overflow a narrow panel.
  assert.match(markup, /viewBox="0 0 240 36"/)
  assert.match(markup, /preserveAspectRatio="none"/)
  assert.doesNotMatch(markup, /width="240px"/)
  // Sparse/invalid points are dropped, never coerced to NaN coordinates.
  assert.doesNotMatch(render([{ from: "bad", attempts: NaN }, { from: "2026-01-01T00:10:00Z", attempts: 3 }]), /NaN/)
  console.log("PASS: sparkline assertions — 1h UTC domain, empty/zero honest state, accessible label+title, coordinate mapping, mobile-safe scaling, invalid-point drop")
} finally {
  await server.close()
}
