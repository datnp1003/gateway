import { useId, useRef, useState } from "react"
import { Button } from "../ui/Button"
import { Input } from "../ui/Input"
import { Select } from "../ui/Select"
import { API_METHODS, publicApiUrl, validateMethod, validatePath } from "../../lib/apiAccess"
import FormError from "./FormError"

/** Adds or edits one rule. Holds its own draft, so list polling never touches the typed text. */
export default function RuleForm({ rule, groupPath, busy, error, onSubmit, onCancel }) {
  const id = useId()
  const pathRef = useRef(null)
  const [method, setMethod] = useState(rule?.method ?? "GET")
  const [path, setPath] = useState(rule?.path ?? "")
  const [invalid, setInvalid] = useState("")
  const message = invalid || error

  const submit = async event => {
    event.preventDefault()
    const next = { method, path: path.trim() }
    const problem = validateMethod(next.method) || validatePath(next.path)
    setInvalid(problem)
    if (problem) { pathRef.current?.focus(); return }
    if (await onSubmit(next) && !rule) { setPath(""); pathRef.current?.focus() }
  }

  return (
    <form onSubmit={submit} noValidate aria-label={rule ? `Edit ${rule.method} ${rule.path}` : "Add an API"} className="space-y-3 text-left">
      <div className="grid gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div>
          <label htmlFor={`${id}-method`} className="block text-xs font-medium mb-1">Method</label>
          <Select id={`${id}-method`} value={method} onChange={e => setMethod(e.target.value)}>
            {API_METHODS.map(name => <option key={name}>{name}</option>)}
          </Select>
        </div>
        <div>
          <label htmlFor={`${id}-path`} className="block text-xs font-medium mb-1">Path after the group path</label>
          <Input
            id={`${id}-path`}
            ref={pathRef}
            autoFocus={!!rule}
            value={path}
            onChange={e => { setPath(e.target.value); setInvalid("") }}
            placeholder="/v1/messages"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={!!message}
            aria-describedby={`${id}-url${message ? ` ${id}-error` : ""}`}
            className="font-mono"
          />
        </div>
      </div>
      <p id={`${id}-url`} className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
        Public URL: {groupPath != null && path.trim()
          ? <code className="text-foreground">{publicApiUrl(window.location.origin, groupPath, path.trim())}</code>
          : "shown here as you type"}
      </p>
      <FormError id={`${id}-error`}>{message}</FormError>
      <div className="flex gap-2">
        <Button type="submit" size="sm" aria-disabled={busy}>{busy ? "Saving…" : rule ? "Save API" : "Add API"}</Button>
        {onCancel && <Button type="button" size="sm" variant="outline" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  )
}
