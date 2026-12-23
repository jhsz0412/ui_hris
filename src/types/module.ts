import type { ComponentType } from "react"
import type { LucideIcon } from "lucide-react"

export type ModuleRoute = {
  path: `/${string}`
  permission: string
  label: string
  title: string
  detail: string
  icon: LucideIcon
  page: ComponentType
}

export type FeatureModule = {
  name: string
  routes: ModuleRoute[]
}
