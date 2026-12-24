import { createElement } from "react"
import { resolveNavigationIcon } from "@/features/navigation/components/icon-registry"

type IconProps = {
  name: string
  className?: string
  size?: number
}

export default function DynamicIcon({ name, className, size = 16 }: IconProps) {
  return createElement(resolveNavigationIcon(name), { className, size, "aria-hidden": "true" })
}
