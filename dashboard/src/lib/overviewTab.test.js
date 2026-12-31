import assert from "node:assert/strict"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { withFetchedData } from "./testServer.js"

const overview = {
  windows: { traffic: { from: "2026-01-01T00:00:00Z", to: "2026-01-02T00:00:00Z" }, groupsHourly: { from: "2026-01-01T09:00:00Z", to: "2026-01-01T10:00:00Z" } },
  requests: {
    today: { uniqueClients: 128, attempts: 18420 }, yesterday: { uniqueClients: 141, attempts: 21905 },
    currentMinute: { attempts: 80, failedRequests: 1, averageLatencyMs: 342 }, previousMinute: { attempts: 200, failedRequests: 2 },
  },
  traffic: [{ from: "2026-01-01T08:00:00Z", attempts: 90, uniqueClients: 12 }, { from: "2026-01-01T09:00:00Z", attempts: 120, uniqueClients: 14 }],
  groups: [
    { groupId: "g1", groupName: "AI", observedEndpoints: 3, requestsPerMinute: 42, measuredSuccessPercent: 99.1, hourly: [{ from: "2026-01-01T09:10:00Z", attempts: 4 }] },
    { groupId: "g2", groupName: "Quiet", observedEndpoints: 1, requestsPerMinute: 1 / 60, measuredSuccessPercent: null, hourly: [] },
  ],
  recentEndpoints: [
    { endpointId: "e1", method: "POST", path: "/ai/v1/chat", latestOutcome: "upstream_response", latestResponseStatus: 200, averageLatencyMs: 812, attempts: 96 },
    { endpointId: "e2", method: "GET", path: "/pay/status", latestOutcome: "network_failure", latestResponseStatus: null, averageLatencyMs: null, attempts: 3 },
  ],
}
let data
await withFetchedData(() => data, async load => {
  const { default: OverviewTab } = await load("/src/components/OverviewTab.jsx")
  const render = value => { data = value; return renderToStaticMarkup(React.createElement(OverviewTab, { onOpenLogs() {} })) }
  const metrics = markup => [...markup.matchAll(/<p data-metric[^>]*>([^<]*)</g)].map(match => match[1])

  // Nothing fetched yet: a loading status and no figures at all.
  const loading = render(undefined)
  assert.match(loading, /role="status"/)
  assert.match(loading, /Loading metrics…/)
  assert.deepEqual(metrics(loading), [])

  const markup = render(overview)
  assert.deepEqual(metrics(markup), ["128", "18,420", "1.25%", "0.342 s"])
  for (const text of ["Unique IPs today", "Total calls today", "Error rate", "Average latency", "Yesterday: 141", "Yesterday: 21,905"]) assert.ok(markup.includes(text), text)
  // 1/80 now against 2/200 before = +0.25 points.
  assert.match(markup, /Up<\/span> 0.25 pts/)
  // Unknown IPs are left out of the count, and the card says so.
  assert.match(markup, /Counts only calls with a recorded IP/)

  // One panel each; the chart covers the whole local day.
  for (const title of ["Traffic today", "Groups in the last hour", "Endpoints called in the last 5 minutes"]) assert.equal(markup.split(`>${title}</h2>`).length - 1, 1, title)
  assert.equal(markup.match(/<polyline fill/g).length, 2)
  assert.ok(markup.includes(Intl.DateTimeFormat().resolvedOptions().timeZone))

  assert.match(markup, /42 calls\/min/)
  assert.match(markup, /99.10% success/)
  // A quiet group is not rounded down to zero, and has no invented success rate.
  assert.match(markup, /0.02 calls\/min/)
  assert.match(markup, /No data yet/)
  assert.match(markup, /HTTP 200/)
  assert.match(markup, /0.812 s/)
  assert.match(markup, /Network error/)

  // Missing numbers are dashes, an empty system says so.
  const empty = render({ windows: overview.windows, requests: {}, traffic: [], groups: [], recentEndpoints: [] })
  assert.deepEqual(metrics(empty), ["—", "—", "—", "—"])
  assert.match(empty, /No groups were called in the last hour/)
  assert.match(empty, /No endpoints were called in the last 5 minutes/)
  assert.doesNotMatch(empty, /<polyline|<circle cx="\d+(\.\d+)?" cy="\d+(\.\d+)?" r="2.5"/)
})
console.log("PASS: overview loading, figures from the API, trend, groups, recent endpoints, empty state")
