import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { withFetchedData } from "./testServer.js"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"

const VIETNAMESE = /[À-ÖØ-öø-ỹ]/
const data = {
  windows: { traffic: { from: "2026-01-01T00:00:00Z", to: "2026-01-02T00:00:00Z" }, groupsHourly: { from: "2026-01-01T09:00:00Z", to: "2026-01-01T10:00:00Z" } },
  requests: { today: { uniqueClients: 1, attempts: 18420 }, yesterday: null, currentMinute: { attempts: 80, failedRequests: 1, averageLatencyMs: 342 }, previousMinute: { attempts: 80, failedRequests: 1 } },
  traffic: [], groups: [], recentEndpoints: [],
}
const screens = ["OverviewTab", "GroupsTab", "EndpointsTab", "RoutesTab", "LogsTab", "LoginScreen", "Sidebar", "Header"]
async function renderAll() {
  const out = {}
  await withFetchedData(url => url.includes("overview") || url.includes("metrics") ? data : url.includes("events") ? { items: [], hasNext: false } : [], async load => {
    for (const name of screens) {
      const { default: Screen } = await load(`/src/components/${name}.jsx`)
      out[name] = renderToStaticMarkup(React.createElement(Screen, { user: { email: "a@example.com" }, title: "Logs" }))
    }
  })
  return out
}

// English is the default; the switch itself is the only Vietnamese on the page.
const english = await renderAll()
for (const [name, markup] of Object.entries(english)) assert.doesNotMatch(markup.replaceAll("Tiếng Việt", ""), /[À-ÖØ-öø-ỹ]|Trang sau/, name)
assert.match(english.OverviewTab, /18,420/)
assert.match(english.OverviewTab, /Same as previous minute/)

// A saved choice switches every screen, including labels held in module constants.
globalThis.localStorage = { getItem: () => "vi" }
const vietnamese = await renderAll()
for (const [name, text] of [["OverviewTab", "18.420"], ["OverviewTab", "Bằng phút trước"], ["Sidebar", "Tổng quan"], ["LoginScreen", "Đăng nhập bằng Google"], ["Header", "English"], ["Header", "Đăng xuất"]]) assert.ok(vietnamese[name].includes(text), `${name}: ${text}`)

// Vietnamese may only appear as the second argument of t(): a bare string would leak into the English UI.
const src = new URL("../", import.meta.url)
for (const file of readdirSync(src, { recursive: true }).filter(name => /\.jsx?$/.test(name) && !/\.test\.js$|LanguageSwitch/.test(name))) {
  readFileSync(new URL(file.replaceAll("\\", "/"), src), "utf8").split("\n").forEach((line, index) => {
    if (VIETNAMESE.test(line.replace(/\/\/.*|\/?\*.*/, "")) && !/\bt\(/.test(line)) assert.fail(`${file}:${index + 1} has untranslated text`)
  })
}
console.log("PASS: i18n assertions — English default, Vietnamese by choice, no untranslated text")
