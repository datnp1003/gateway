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
  assert.match(loading, /Đang tải số liệu…/)
  assert.deepEqual(metrics(loading), [])

  const markup = render(overview)
  assert.deepEqual(metrics(markup), ["128", "18.420", "1,25%", "0,342 s"])
  for (const text of ["IP khác nhau hôm nay", "Tổng lượt gọi hôm nay", "Tỷ lệ lỗi", "Độ trễ trung bình", "Hôm qua: 141", "Hôm qua: 21.905"]) assert.ok(markup.includes(text), text)
  // 1/80 now against 2/200 before = +0.25 points.
  assert.match(markup, /Tăng<\/span> 0,25 điểm/)
  // Unknown IPs are left out of the count, and the card says so.
  assert.match(markup, /Chỉ tính các lượt gọi có ghi nhận IP/)

  // One panel each; the chart covers the whole local day.
  for (const title of ["Lưu lượng hôm nay", "Groups trong 1 giờ qua", "Endpoint được gọi trong 5 phút qua"]) assert.equal(markup.split(`>${title}</h2>`).length - 1, 1, title)
  assert.equal(markup.match(/<polyline fill/g).length, 2)
  assert.ok(markup.includes(Intl.DateTimeFormat().resolvedOptions().timeZone))

  assert.match(markup, /42 lượt\/phút/)
  assert.match(markup, /99,10% thành công/)
  // A quiet group is not rounded down to zero, and has no invented success rate.
  assert.match(markup, /0,02 lượt\/phút/)
  assert.match(markup, /Chưa có số liệu/)
  assert.match(markup, /HTTP 200/)
  assert.match(markup, /0,812 s/)
  assert.match(markup, /Lỗi mạng/)

  // Missing numbers are dashes, an empty system says so.
  const empty = render({ windows: overview.windows, requests: {}, traffic: [], groups: [], recentEndpoints: [] })
  assert.deepEqual(metrics(empty), ["—", "—", "—", "—"])
  assert.match(empty, /Chưa có group nào được gọi trong 1 giờ qua/)
  assert.match(empty, /Chưa có endpoint nào được gọi trong 5 phút qua/)
  assert.doesNotMatch(empty, /<polyline|<circle cx="\d+(\.\d+)?" cy="\d+(\.\d+)?" r="2.5"/)
})
console.log("PASS: overview loading, figures from the API, trend, groups, recent endpoints, empty state")
