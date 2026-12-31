import { Languages } from "lucide-react"
import { language, switchLanguage } from "../lib/i18n.js"
import { Button } from "./ui/Button"

/** Names the language it switches to, written in that language. */
export default function LanguageSwitch({ view, className }) {
  const [code, name] = language === "vi" ? ["en", "English"] : ["vi", "Tiếng Việt"]
  return <Button id="btn-language" variant="ghost" icon={Languages} lang={code} onClick={() => switchLanguage(view)} className={className}>{name}</Button>
}
