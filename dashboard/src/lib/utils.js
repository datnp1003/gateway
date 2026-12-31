import { clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Without this, tailwind-merge reads our sizes (text-body…) as colours and drops them.
const twMerge = extendTailwindMerge({
  extend: {
    theme: { radius: ["control", "card"] },
    classGroups: { "font-size": [{ text: ["title", "heading", "body", "label", "note"] }] },
  },
})

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
