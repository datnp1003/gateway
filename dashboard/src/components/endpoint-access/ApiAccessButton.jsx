import { useState } from "react"
import { createPortal } from "react-dom"
import { Lock, LockOpen, TriangleAlert } from "lucide-react"
import { Button } from "../ui/Button"
import { accessSummary } from "../../lib/apiAccess"
import ApiAccessModal from "./ApiAccessModal"

const ICONS = { open: LockOpen, locked: Lock, blocked: TriangleAlert }

/** Always-visible lock state of an endpoint; opens the "API access" dialog. */
export default function ApiAccessButton({ endpoint, groupPath, onChanged }) {
  const [managing, setManaging] = useState(false)
  const { state, label } = accessSummary(endpoint)
  const Icon = ICONS[state]

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-haspopup="dialog"
        aria-label={`${label}. Manage API access for ${endpoint.name}`}
        title="Manage API access"
        onClick={() => setManaging(true)}
        className={`font-sans! ${state === "blocked" ? "border-destructive/50 text-destructive" : ""}`}
      >
        <Icon aria-hidden="true" /> {label}
      </Button>
      {managing && createPortal(
        <ApiAccessModal endpoint={endpoint} groupPath={groupPath} onChanged={onChanged} onClose={() => setManaging(false)} />,
        document.body,
      )}
    </>
  )
}
