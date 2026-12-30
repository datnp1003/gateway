import { useState } from "react"
import { Lock, LockOpen, Pencil, Trash2 } from "lucide-react"
import { Badge } from "../ui/Badge"
import { Button } from "../ui/Button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/Table"
import { publicApiUrl } from "../../lib/apiAccess"
import FormError from "./FormError"
import RuleForm from "./RuleForm"

// Below 640 px each row becomes a small grid instead of scrolling sideways. Changing `display`
// drops the native table semantics, hence the explicit roles.
const ROW = "max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:items-center"
const CELL = "px-3! py-3! max-sm:px-0!"

const focusLater = id => requestAnimationFrame(() => document.getElementById(id)?.focus())

export default function RuleTable({ rules, groupPath, busy, error, onUpdate, onDelete, emptyText, headingId }) {
  const [active, setActive] = useState(null) // { mode: "edit" | "delete", rule }

  const close = focusId => { setActive(null); focusLater(focusId) }

  // Keep an open editor on screen even if the rule was removed elsewhere meanwhile.
  const rows = active && !rules.some(rule => rule.id === active.rule.id) ? [...rules, active.rule] : rules
  if (!rows.length) return <p className="rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">{emptyText}</p>

  return (
    <Table role="table" aria-labelledby={headingId} className="min-w-0! max-sm:block">
      <TableHeader role="rowgroup" className="max-sm:sr-only">
        <TableRow role="row">
          <TableHead role="columnheader" className="px-3">API</TableHead>
          <TableHead role="columnheader" className="px-3">Access</TableHead>
          <TableHead role="columnheader" className="px-3 text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody role="rowgroup" className="max-sm:block">
        {rows.map(rule => {
          const name = `${rule.method} ${rule.path}`
          const mode = active?.rule.id === rule.id ? active.mode : null
          const ruleError = error?.key === rule.id ? error.message : ""
          const ruleBusy = busy === rule.id

          if (mode === "edit") return (
            <TableRow key={rule.id} role="row" className="max-sm:block">
              <TableCell role="cell" colSpan={3} className={`${CELL} max-sm:block`}>
                <RuleForm
                  rule={active.rule}
                  groupPath={groupPath}
                  busy={ruleBusy}
                  error={ruleError}
                  onCancel={() => close(`edit-${rule.id}`)}
                  onSubmit={async next => {
                    const changes = Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== active.rule[key]))
                    const saved = !Object.keys(changes).length || await onUpdate(rule, changes, `${next.method} ${next.path} saved.`)
                    if (saved) close(`edit-${rule.id}`)
                    return saved
                  }}
                />
              </TableCell>
            </TableRow>
          )

          return (
            <TableRow key={rule.id} role="row" className={ROW}>
              <TableCell role="cell" className={`${CELL} max-sm:col-span-2 max-sm:pb-0!`}>
                <div className="flex flex-wrap items-center gap-2 font-mono text-sm">
                  <Badge variant="secondary">{rule.method}</Badge>
                  <span className="min-w-0 [overflow-wrap:anywhere]">{rule.path}</span>
                </div>
                {groupPath != null && <code className="mt-1 block text-xs text-muted-foreground [overflow-wrap:anywhere]">{publicApiUrl(window.location.origin, groupPath, rule.path)}</code>}
                {ruleError && <div className="mt-2"><FormError>{ruleError}</FormError></div>}
              </TableCell>
              {mode === "delete" ? (
                <TableCell role="cell" colSpan={2} className={`${CELL} max-sm:col-span-2`}>
                  <div role="group" aria-label={`Confirm deleting ${name}`} className="flex items-center justify-end gap-2 max-sm:justify-start">
                    <span className="text-xs">Delete?</span>
                    <Button
                      autoFocus
                      size="sm"
                      variant="outline"
                      onClick={() => close(`delete-${rule.id}`)}
                    >Cancel</Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      aria-disabled={ruleBusy}
                      aria-label={`Delete ${name}`}
                      onClick={async () => { if (await onDelete(rule)) close(headingId) }}
                    >{ruleBusy ? "Deleting…" : "Delete"}</Button>
                  </div>
                </TableCell>
              ) : (
                <>
                  <TableCell role="cell" className={CELL}>
                    <Button
                      size="sm"
                      variant="outline"
                      aria-disabled={ruleBusy}
                      aria-label={`${rule.isEnabled ? "Open" : "Locked"}: ${name}. ${rule.isEnabled ? "Lock" : "Open"} this API`}
                      title={rule.isEnabled ? "Lock this API" : "Open this API"}
                      onClick={() => onUpdate(rule, { isEnabled: !rule.isEnabled }, `${name} is now ${rule.isEnabled ? "locked" : "open"}.`)}
                      className={`w-24 ${rule.isEnabled ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400" : "bg-muted text-muted-foreground"}`}
                    >
                      {rule.isEnabled ? <LockOpen aria-hidden="true" /> : <Lock aria-hidden="true" />}
                      {rule.isEnabled ? "Open" : "Locked"}
                    </Button>
                  </TableCell>
                  <TableCell role="cell" className={CELL}>
                    <div className="flex justify-end gap-1">
                      <Button id={`edit-${rule.id}`} size="sm" variant="outline" aria-label={`Edit ${name}`} title="Edit" onClick={() => setActive({ mode: "edit", rule })}>
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button id={`delete-${rule.id}`} size="sm" variant="outline" aria-label={`Delete ${name}`} title="Delete" onClick={() => setActive({ mode: "delete", rule })} className="text-destructive">
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </>
              )}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
