import { Search } from "lucide-react"
import { Input } from "./Field"

export function SearchInput(props) {
  return (
    <div className="relative">
      <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" className="pl-10" {...props} />
    </div>
  )
}
