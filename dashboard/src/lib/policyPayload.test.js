import assert from "node:assert/strict"
import { ipRangesPayload, rateLimitPayload, splitRanges, validateRanges, validateRateLimit } from "./policyPayload.js"

// The API reads null as "keep the old value", so an emptied box must send "" or 0.
for (const text of ["", "  ", "\n", " , \n,"]) assert.strictEqual(ipRangesPayload(text), "", JSON.stringify(text))
for (const text of ["", "   "]) assert.strictEqual(rateLimitPayload(text), 0)
assert.equal(JSON.stringify({ rateLimitPerMinute: rateLimitPayload(""), allowedIpRanges: ipRangesPayload("") }), '{"rateLimitPerMinute":0,"allowedIpRanges":""}')

assert.equal(ipRangesPayload("192.0.2.0/24\n 198.51.100.7 ,\r\n2001:db8::/32"), "192.0.2.0/24,198.51.100.7,2001:db8::/32")
assert.strictEqual(rateLimitPayload(" 120 "), 120)
assert.strictEqual(rateLimitPayload("0"), 0)
assert.deepEqual(splitRanges(null), [])

for (const text of ["", "0", "120", "1000000"]) assert.equal(validateRateLimit(text), "", text)
for (const text of ["-1", "1.5", "1e3", "abc", "1000001"]) assert.notEqual(validateRateLimit(text), "", text)
for (const text of ["", "192.0.2.1", "192.0.2.0/24", "0.0.0.0/0", "2001:db8::1", "::/0", "::ffff:192.0.2.1"]) assert.equal(validateRanges(text), "", text)
for (const text of ["192.0.2", "192.0.2.256", "192.0.2.0/33", "192.0.2.0/", "192.0.2.0/24/1", "2001:db8::/129", "example.com", "192.0.2.1\nx"]) assert.notEqual(validateRanges(text), "", text)
console.log("PASS: clearing sends an empty value, IP and rate limit validation")
