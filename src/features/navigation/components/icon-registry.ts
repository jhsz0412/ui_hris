import * as Lucide from "lucide-react"
import type { LucideIcon } from "lucide-react"

const registry = (Lucide as unknown as { icons: Record<string, LucideIcon> }).icons ?? {}

export const allNavigationIconNames = Object.keys(registry).sort((a, b) => a.localeCompare(b))

export function resolveNavigationIcon(name: string): LucideIcon {
  return registry[name] ?? Lucide.Circle
}
