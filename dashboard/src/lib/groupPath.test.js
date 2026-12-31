import assert from "node:assert/strict"
import { groupPrefix, joinGroupPath, pastedRulePath, publicEndpointUrl, splitGroupPath } from "./groupPath.js"

for (const path of ["ai", "/ai", "/ai/", "ai/"]) assert.equal(groupPrefix(path), "/ai", path)
for (const path of ["", "/", null, undefined]) assert.equal(groupPrefix(path), "", String(path))

// Shown with the group, stored without it.
assert.equal(joinGroupPath("ai", "/v1/models"), "/ai/v1/models")
assert.equal(joinGroupPath("ai", "/"), "/ai/")
assert.equal(joinGroupPath("", "/v1/models"), "/v1/models")
assert.equal(splitGroupPath("ai", "/ai/v1/models"), "/v1/models")
assert.equal(splitGroupPath("ai", "/ai/"), "/")
// Only a whole segment is the group, and the match is case-sensitive like the gateway.
for (const path of ["/v1/models", "/ai-old/v1", "/aix", "/AI/v1", "/ai", "/v1/ai/x"]) assert.equal(splitGroupPath("ai", path), path)
assert.equal(splitGroupPath("", "/v1/models"), "/v1/models")
// Only the first occurrence goes: a backend path may repeat the group name.
assert.equal(splitGroupPath("ai", "/ai/ai/x"), "/ai/x")
for (const path of ["/", "/v1/models", "/v1/Models/"]) assert.equal(splitGroupPath("ai", joinGroupPath("ai", path)), path)

assert.equal(pastedRulePath("ai", " https://example.com/ai/v1/models \n"), "/v1/models")
assert.equal(pastedRulePath("ai", "http://localhost:5075/ai/v1/models"), "/v1/models")
assert.equal(pastedRulePath("ai", "/ai/v1/models"), "/v1/models")
assert.equal(pastedRulePath("ai", "/v1/models"), "/v1/models")

assert.equal(publicEndpointUrl("https://example.com/", "/ai/", "/v1/{**catch-all}"), "https://example.com/ai/v1")
assert.equal(publicEndpointUrl("https://example.com", "ai", "/{**catch-all}"), "https://example.com/ai")
assert.equal(publicEndpointUrl("https://example.com", "ai", "/v1/models"), "https://example.com/ai/v1/models")
console.log("PASS: group prefix join, split, paste and public URL")
