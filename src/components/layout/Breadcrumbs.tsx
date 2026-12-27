import { Link, useLocation } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { useNavigationTree } from "@/features/navigation/hooks/use-navigation"
import type { NavigationTreeItem, NavigationTreeSection } from "@/features/navigation/schemas/navigation-schema"

type Crumb = { label: string; route: string | null }
function findItemTrail(items: NavigationTreeItem[], pathname: string, ancestors: Crumb[]): Crumb[] | null {
  for (const item of items) {
    const trail = [...ancestors, { label: item.label, route: item.route }]
    if (item.route && (pathname === item.route || pathname.startsWith(item.route + "/"))) return trail
    const nested = findItemTrail(item.children, pathname, trail)
    if (nested) return nested
  }
  return null
}

function findTrail(sections: NavigationTreeSection[], pathname: string): Crumb[] {
  for (const section of sections) {
    const itemTrail = findItemTrail(section.items, pathname, [])
    if (itemTrail) {
      return [{ label: section.label, route: null }, ...itemTrail]
    }
  }
  if (pathname === "/account") return [{ label: "Account", route: "/account" }]
  if (pathname === "/sso/link/complete") return [{ label: "Account", route: "/account" }]
  return []
}

export default function Breadcrumbs({ enabled }: { enabled: boolean }) {
  const { pathname } = useLocation()
  const tree = useNavigationTree(enabled)
  const trail = enabled && tree.data ? findTrail(tree.data, pathname) : pathname === "/account" ? [{ label: "Account", route: "/account" }] : []

  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li>
          <Link to="/dashboard" className="hover:text-primary hover:underline transition-colors">Home</Link>
        </li>
        {trail.map(({ label, route }, index) => {
          const last = index === trail.length - 1
          return (
            <li key={`${label}-${index}`} className="flex items-center gap-1.5">
              <ChevronRight size={14} aria-hidden="true" className="text-muted-foreground" />
              {last
                ? <span aria-current="page" className="font-medium text-foreground">{label}</span>
                : route ? <Link to={route} className="hover:text-primary hover:underline transition-colors">{label}</Link> : <span>{label}</span>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
