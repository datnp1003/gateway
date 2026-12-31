import assert from "node:assert/strict"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { withFetchedData } from "./testServer.js"

const event = { id: 1, occurredAt: "2026-01-01T00:00:00Z", method: "GET", requestPath: "/ai/v1/models", endpoint: { name: "Models" }, group: { name: "AI" },
  outcome: "upstream_response", clientIp: "192.0.2.7", responseStatus: 200, durationMs: 812.4 }
const items = [event, { ...event, id: 2, outcome: "network_failure", clientIp: null, responseStatus: null, durationMs: null }]

await withFetchedData(url => url.includes("/events") ? { items, hasNext: false, nextCursor: null } : [], async load => {
  const { default: LogsTab } = await load("/src/components/LogsTab.jsx")
  const markup = renderToStaticMarkup(React.createElement(LogsTab))

  // All columns are kept, with the client IP between the outcome and the HTTP status.
  const headers = [...markup.matchAll(/<th [^>]*>([^<]*)<\/th>/g)].map(match => match[1])
  assert.deepEqual(headers, ["Thời gian", "Đường dẫn", "Endpoint", "Kết quả", "IP gọi đến", "Mã HTTP", "Độ trễ"])

  const rows = [...markup.matchAll(/<tr class[^>]*>(.*?)<\/tr>/g)].map(match => [...match[1].matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(cell => cell[1].replace(/<[^>]*>/g, "")))
  assert.equal(rows.length, 2)
  for (const row of rows) assert.equal(row.length, 7)
  assert.deepEqual(rows[0].slice(3), ["Backend đã trả lời", "192.0.2.7", "200", "812,4 ms"])
  // Missing values read as a dash, never as 0 or "null".
  assert.deepEqual(rows[1].slice(3), ["Lỗi mạng", "—", "—", "—"])
})
await withFetchedData(url => url.includes("/events") ? { items: [], hasNext: false, nextCursor: null } : [], async load => {
  const { default: LogsTab } = await load("/src/components/LogsTab.jsx")
  assert.match(renderToStaticMarkup(React.createElement(LogsTab)), /Không có lượt gọi nào trong khoảng này/)
})
console.log("PASS: logs columns, client IP position, dashes for missing values, empty state")
