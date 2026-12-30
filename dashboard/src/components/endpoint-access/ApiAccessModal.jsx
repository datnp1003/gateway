import { useId, useState } from "react"
import { TriangleAlert } from "lucide-react"
import Modal from "../ui/Modal"
import { Button } from "../ui/Button"
import {
  accessSummary, createRule, deleteRule, setRestricted, setStrippedHeaders, updateRule, validateHeaderNames,
} from "../../lib/apiAccess"
import FormError from "./FormError"
import RuleForm from "./RuleForm"
import RuleTable from "./RuleTable"

const MODES = [
  { restricted: false, title: "Open all APIs", text: "Every path of this endpoint can be called. The list below is not enforced." },
  { restricted: true, title: "Only listed APIs", text: "Only APIs marked Open can be called. Locked and unlisted APIs return 404; another method on an open path returns 405." },
]

/**
 * `endpoint` is replaced on every list refresh. Everything the user is typing lives in drafts
 * (null = untouched), so a refresh updates the saved state without losing input.
 */
export default function ApiAccessModal({ endpoint, groupPath, onChanged, onClose }) {
  const id = useId()
  const [saved, setSaved] = useState(null) // result of the last write, shown until the next refresh
  const [modeDraft, setModeDraft] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [headersDraft, setHeadersDraft] = useState(null)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null) // { key, message }
  const [status, setStatus] = useState("")

  const current = saved?.base === endpoint ? saved.value : endpoint
  const rules = current.apiRules ?? []
  const summary = accessSummary(current)
  const restricted = modeDraft ?? !!current.restrictToApiRules
  const modeChanged = restricted !== !!current.restrictToApiRules
  const headers = headersDraft ?? current.strippedRequestHeaders ?? ""

  // `apply` turns the API answer into the fields to show right away.
  const run = async (key, request, apply, message) => {
    if (busy) return false
    setBusy(key); setError(null); setStatus("")
    try {
      const result = await request()
      setSaved({ base: endpoint, value: { ...current, ...apply(result) } })
      setStatus(message)
      onChanged()
      return true
    } catch (ex) {
      setError({ key, message: ex.message || "Request failed" })
      return false
    } finally {
      setBusy(null)
    }
  }
  // The confirm buttons disappear when used; hand keyboard focus back to the selected mode.
  const focusMode = () => requestAnimationFrame(() => document.querySelector(`input[name="${id}-mode"]:checked`)?.focus())
  const errorFor = key => error?.key === key ? error.message : ""

  const saveMode = async () => {
    if (!modeChanged) return
    if (restricted && summary.open === 0 && !confirming) { setConfirming(true); return }
    const ok = await run("mode", () => setRestricted(endpoint.id, restricted), () => ({ restrictToApiRules: restricted }),
      restricted ? "Only listed APIs can be called now." : "All APIs are open now.")
    if (confirming) { setConfirming(false); focusMode() }
    if (ok) setModeDraft(null)
  }

  const saveHeaders = async event => {
    event.preventDefault()
    const value = headers.trim()
    const problem = validateHeaderNames(value)
    if (problem) { setError({ key: "headers", message: problem }); return }
    const ok = await run("headers", () => setStrippedHeaders(endpoint.id, value), () => ({ strippedRequestHeaders: value || null }),
      value ? "Removed headers saved." : "No request header is removed now.")
    if (ok) setHeadersDraft(null)
  }

  return (
    <Modal onClose={onClose} label={`API access for ${endpoint.name}`}>
      <div className="bg-card border rounded-xl text-sm">
        <div className="sticky top-0 z-10 bg-card border-b rounded-t-xl px-4 sm:px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 font-semibold [overflow-wrap:anywhere]">API access · <span className="font-mono">{endpoint.name}</span></h2>
            <button type="button" onClick={onClose} aria-label="Close dialog" className="px-1 text-lg leading-none text-muted-foreground hover:text-foreground cursor-pointer">✕</button>
          </div>
          <p className={`mt-1 text-xs ${summary.state === "blocked" ? "text-destructive font-semibold" : "text-muted-foreground"}`}>Now: {summary.label}</p>
          <p role="status" className="text-xs text-emerald-400">{status}</p>
        </div>

        <div className="px-4 sm:px-6 py-5 space-y-6">
          {summary.state === "blocked" && (
            <p className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              Nothing is open: every request to this endpoint returns 404. Open or add an API below.
            </p>
          )}

          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold">Which APIs can be called</legend>
            {MODES.map(mode => (
              <label key={mode.title} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${restricted === mode.restricted ? "border-primary bg-accent" : ""}`}>
                <input
                  type="radio"
                  name={`${id}-mode`}
                  checked={restricted === mode.restricted}
                  onChange={() => { setModeDraft(mode.restricted); setConfirming(false) }}
                  aria-describedby={`${id}-mode-${mode.restricted}`}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span>
                  <span className="block font-medium">{mode.title}</span>
                  <span id={`${id}-mode-${mode.restricted}`} className="block text-xs text-muted-foreground">{mode.text}</span>
                </span>
              </label>
            ))}
            <FormError>{errorFor("mode")}</FormError>
            {confirming ? (
              <div role="alertdialog" aria-labelledby={`${id}-confirm`} className="space-y-3 rounded-lg border border-destructive/40 p-3">
                <p id={`${id}-confirm`} className="text-xs">No API is open yet. Locking now blocks <strong>every</strong> request to this endpoint until you open one.</p>
                <div className="flex flex-wrap gap-2">
                  <Button autoFocus size="sm" variant="outline" onClick={() => { setConfirming(false); setModeDraft(null); focusMode() }}>Keep all open</Button>
                  <Button size="sm" variant="destructive" aria-disabled={busy === "mode"} onClick={saveMode}>{busy === "mode" ? "Saving…" : "Block everything"}</Button>
                </div>
              </div>
            ) : (
              <Button size="sm" aria-disabled={!modeChanged || busy === "mode"} className="aria-disabled:opacity-50 aria-disabled:cursor-not-allowed" onClick={saveMode}>
                {busy === "mode" ? "Saving…" : "Save mode"}
              </Button>
            )}
          </fieldset>

          <section className="space-y-3">
            <h3 id={`${id}-rules`} tabIndex={-1} className="font-semibold">Listed APIs</h3>
            {!current.restrictToApiRules && rules.length > 0 && (
              <p className="text-xs text-muted-foreground">Not enforced yet: all APIs stay open until you save “Only listed APIs”.</p>
            )}
            <RuleTable
              rules={rules}
              groupPath={groupPath}
              busy={busy}
              error={error}
              headingId={`${id}-rules`}
              emptyText="No APIs listed yet. Add the first one below."
              onUpdate={(rule, changes, message) => run(rule.id, () => updateRule(endpoint.id, rule.id, changes),
                result => ({ apiRules: rules.map(item => item.id === rule.id ? { ...item, ...changes, ...result } : item) }), message)}
              onDelete={rule => run(rule.id, () => deleteRule(endpoint.id, rule.id),
                () => ({ apiRules: rules.filter(item => item.id !== rule.id) }), `${rule.method} ${rule.path} deleted.`)}
            />
            <div className="space-y-3 rounded-lg border p-3">
              <h4 className="font-medium">Add an API</h4>
              <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                <li>Write the path after the group path{groupPath != null && <> <code className="[overflow-wrap:anywhere]">/{groupPath.replace(/^\/+|\/+$/g, "")}</code></>}. This endpoint serves <code className="[overflow-wrap:anywhere]">{endpoint.pathPattern}</code>.</li>
                <li>The path must match exactly, including upper and lower case and a trailing slash.</li>
                <li>HEAD and OPTIONS are not included with GET or POST. Add a separate row for each.</li>
              </ul>
              <RuleForm
                groupPath={groupPath}
                busy={busy === "add"}
                error={errorFor("add")}
                onSubmit={next => run("add", () => createRule(endpoint.id, next), rule => ({ apiRules: [...rules, rule] }), `${next.method} ${next.path} added and open.`)}
              />
            </div>
          </section>

          <form onSubmit={saveHeaders} noValidate className="space-y-3">
            <h3><label htmlFor={`${id}-headers`} className="font-semibold">Remove request headers</label></h3>
            <p id={`${id}-headers-help`} className="text-xs text-muted-foreground">Header names separated by commas or new lines. They are removed before the request reaches the destination, in both modes. Leave empty to remove none.</p>
            <textarea
              id={`${id}-headers`}
              rows={3}
              value={headers}
              onChange={e => { setHeadersDraft(e.target.value); if (error?.key === "headers") setError(null) }}
              placeholder={"X-Forwarded-For\nX-Real-IP"}
              spellCheck={false}
              aria-invalid={!!errorFor("headers")}
              aria-describedby={`${id}-headers-help${errorFor("headers") ? ` ${id}-headers-error` : ""}`}
              className="w-full bg-input border rounded-lg px-3 py-2 text-sm font-mono placeholder:text-muted-foreground resize-y"
            />
            <FormError id={`${id}-headers-error`}>{errorFor("headers")}</FormError>
            <Button type="submit" size="sm" aria-disabled={busy === "headers"}>{busy === "headers" ? "Saving…" : "Save headers"}</Button>
          </form>
        </div>
      </div>
    </Modal>
  )
}
