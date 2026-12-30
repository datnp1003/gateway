import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import {
  accessSummary, publicApiUrl, validateMethod, validatePath, validateHeaderNames,
  setRestricted, setStrippedHeaders, createRule, updateRule, deleteRule,
} from "./apiAccess.js"
import { buildFullPayload } from "./endpointPayload.js"

// ── Label by number of open / total APIs ──
const rules = (open, locked) => [...Array(open).fill({ isEnabled: true }), ...Array(locked).fill({ isEnabled: false })]
const label = (restrictToApiRules, apiRules) => accessSummary({ restrictToApiRules, apiRules }).label
assert.equal(label(false, []), "Open · all APIs")
assert.equal(label(false, rules(1, 3)), "Open · all APIs")
assert.equal(label(undefined, undefined), "Open · all APIs")
assert.equal(label(true, rules(6, 2)), "Locked · 6 of 8 APIs open")
assert.equal(label(true, rules(1, 0)), "Locked · 1 of 1 API open")
assert.equal(label(true, rules(0, 3)), "Locked · nothing open")
assert.equal(label(true, []), "Locked · nothing open")
assert.equal(accessSummary({ restrictToApiRules: true, apiRules: rules(0, 3) }).state, "blocked")

// ── Method ──
for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]) assert.equal(validateMethod(method), "")
for (const method of ["", "TRACE", "CONNECT", "get"]) assert.notEqual(validateMethod(method), "", method)

// ── Path ──
for (const path of ["/", "/v1/messages", "/v1/Messages/", "/a-b_c.d~e/!$&'()+,;=:@", "/.well-known/x", "/v1/...", `/${"a".repeat(499)}`])
  assert.equal(validatePath(path), "", path)
for (const path of ["", "v1/messages", "/v1//messages", "//v1", "/v1/./a", "/v1/../a", "/v1/..", "/v1/%2f", "/v1\\a", "/v1?x=1", "/v1#a",
  "/v1/*", "/v1/{**catch-all}", "/v1/a b", "/v1/a\n", "/v1/é", "/v1/😀", `/${"a".repeat(500)}`])
  assert.notEqual(validatePath(path), "", JSON.stringify(path))
assert.match(validatePath("/v1/😀"), /😀/)

// ── Header names ──
for (const value of ["", "X-Forwarded-For", "X-Real-IP, Forwarded\nX_Trace\r\n", ",,\n"]) assert.equal(validateHeaderNames(value), "", value)
for (const name of ["Host", "content-length", "Transfer-Encoding", "Connection", "Upgrade", "Content-Type"])
  assert.match(validateHeaderNames(`X-Ok, ${name}`), new RegExp(`^${name} cannot`))
for (const value of ["X Bad", "X:Bad", "X-é", "a".repeat(4001)]) assert.notEqual(validateHeaderNames(value), "", value.slice(0, 10))

// ── Public URL ──
assert.equal(publicApiUrl("https://example.com", "9r", "/v1/messages"), "https://example.com/9r/v1/messages")
assert.equal(publicApiUrl("https://example.com/", "/team/9r/", "/"), "https://example.com/team/9r/")

// ── The Enabled switch must not echo the lock back from possibly stale data ──
const endpoint = { id: "e1", groupId: "g1", name: "n", pathPattern: "/", destination: "http://example.com", isEnabled: true,
  restrictToApiRules: false, strippedRequestHeaders: "X-A", apiRules: [] }
const toggled = buildFullPayload(endpoint, { isEnabled: false })
assert.equal(toggled.isEnabled, false)
for (const key of ["restrictToApiRules", "strippedRequestHeaders", "apiRules"]) assert.ok(!(key in toggled), key)
const tab = readFileSync(new URL("../components/EndpointsTab.jsx", import.meta.url), "utf8")
assert.ok(tab.includes("buildFullPayload(endpoint, { isEnabled: !endpoint.isEnabled })"), "Enabled switch must use buildFullPayload")
assert.ok(!/restrictToApiRules|strippedRequestHeaders/.test(tab), "EndpointsTab must not send the access fields")

// ── API calls send only the edited fields and surface the API error verbatim ──
globalThis.sessionStorage = { getItem: () => null, removeItem() {} }
let call
let reply = () => new Response("{}", { status: 200 })
globalThis.fetch = async (url, options) => { call = [options.method, url, options.body && JSON.parse(options.body)]; return reply() }
const base = "/api/management/endpoints/e1"
await setRestricted("e1", true); assert.deepEqual(call, ["PUT", base, { restrictToApiRules: true }])
await setStrippedHeaders("e1", ""); assert.deepEqual(call, ["PUT", base, { strippedRequestHeaders: "" }])
await createRule("e1", { method: "GET", path: "/a" }); assert.deepEqual(call, ["POST", `${base}/api-rules`, { method: "GET", path: "/a" }])
await updateRule("e1", "r1", { isEnabled: false }); assert.deepEqual(call, ["PUT", `${base}/api-rules/r1`, { isEnabled: false }])
reply = () => new Response(null, { status: 204 })
assert.equal(await deleteRule("e1", "r1"), null); assert.deepEqual(call, ["DELETE", `${base}/api-rules/r1`, undefined])
reply = () => new Response('{"error":"Already listed."}', { status: 409 })
await assert.rejects(createRule("e1", { method: "GET", path: "/a" }), { message: "Already listed." })
reply = () => new Response("", { status: 404 })
await assert.rejects(deleteRule("e1", "r1"), { message: "Request failed (404)." })

console.log("PASS: API access labels, validation, public URL, minimal payloads and API errors")
