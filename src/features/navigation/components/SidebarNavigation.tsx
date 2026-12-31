import { LoadingState } from "@/components/ui/loading-state"
import { useState, type CSSProperties } from "react"
import { NavLink, useLocation } from "react-router-dom"
import { ChevronDown, ExternalLink as ExternalLinkIcon } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useNavigationTree } from "@/features/navigation/hooks/use-navigation"
import type { NavigationTreeItem } from "@/features/navigation/schemas/navigation-schema"
import DynamicIcon from "@/features/navigation/components/DynamicIcon"

function routeIsActive(route: string | null, pathname: string) {
  if (!route) return false
  return pathname === route || pathname.startsWith(route + "/")
}

function containsActive(item: NavigationTreeItem, pathname: string): boolean {
  return routeIsActive(item.route, pathname) || item.children.some(child => containsActive(child, pathname))
}

type SidebarItemProps = {
  item: NavigationTreeItem
  depth: number
  pathname: string
  expanded: Record<string, boolean>
  onToggle: (id: string, currentlyOpen: boolean) => void
  onNavigate?: () => void
  collapsed: boolean
}

function SidebarItem({ item, depth, pathname, expanded, onToggle, onNavigate, collapsed }: SidebarItemProps) {
  const paddingLeft = 12 + depth * 14
  const active = routeIsActive(item.route, pathname)
  const linkClass = (isActive: boolean) => cn(
    "flex items-center gap-2.5 rounded-lg py-2 pr-3 text-sm font-medium transition-colors",
    isActive || active
      ? "bg-accent text-accent-foreground"
      : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
    collapsed && "md:justify-center md:pr-0 md:group-hover/sidebar:justify-start md:group-hover/sidebar:pr-3",
  )
  const itemStyle: CSSProperties = collapsed
    ? ({ "--indent": `${paddingLeft}px` } as CSSProperties)
    : { paddingLeft }
  const indentClass = collapsed
    ? "pl-[var(--indent)] md:pl-0 md:group-hover/sidebar:pl-[var(--indent)]"
    : undefined
  const hiddenUntilHover = collapsed ? "md:hidden md:group-hover/sidebar:inline" : undefined
  const labelClass = cn("flex-1 truncate", collapsed && "md:hidden md:group-hover/sidebar:block")

  if (item.menuType === 1) {
    const hasChildren = item.children.length > 0
    const open = expanded[item.id] ?? containsActive(item, pathname)
    return <li>
      <button
        type="button"
        aria-expanded={open}
        disabled={!hasChildren}
        onClick={() => onToggle(item.id, open)}
        style={itemStyle}
        className={cn(linkClass(false), indentClass,
          "w-full text-left disabled:cursor-default disabled:opacity-100")}
      >
        <DynamicIcon name={item.icon} className="shrink-0" />
        <span className={labelClass}>{item.label}</span>
        {hasChildren && <ChevronDown size={15} aria-hidden="true"
          className={cn("shrink-0 transition-transform", open && "rotate-180", hiddenUntilHover)} />}
      </button>
      {open && hasChildren && <ul className={cn(
        "mt-0.5 space-y-0.5 border-l border-border pl-2",
        collapsed && "md:border-l-0 md:pl-0 md:group-hover/sidebar:border-l md:group-hover/sidebar:pl-2",
      )}>
        {item.children.map(child => <SidebarItem key={child.id} item={child} depth={depth + 1}
          pathname={pathname} expanded={expanded} onToggle={onToggle} onNavigate={onNavigate}
          collapsed={collapsed} />)}
      </ul>}
    </li>
  }

  if (item.menuType === 3 && item.externalUrl) {
    return <li>
      <a href={item.externalUrl} target={item.openInNewTab ? "_blank" : undefined}
        rel={item.openInNewTab ? "noopener noreferrer" : undefined}
        style={itemStyle} className={cn(linkClass(false), indentClass)} onClick={onNavigate}>
        <DynamicIcon name={item.icon} className="shrink-0" />
        <span className={labelClass}>{item.label}</span>
        <ExternalLinkIcon size={13} aria-hidden="true" className={cn("shrink-0 opacity-70", hiddenUntilHover)} />
      </a>
    </li>
  }

  if (!item.route) return null
  return <li>
    <NavLink to={item.route} onClick={onNavigate} style={itemStyle}
      className={({ isActive }) => cn(linkClass(isActive), indentClass)}>
      <DynamicIcon name={item.icon} className="shrink-0" />
      <span className={labelClass}>{item.label}</span>
    </NavLink>
  </li>
}

export default function SidebarNavigation({ enabled, collapsed = false, onNavigate }: {
  enabled: boolean
  collapsed?: boolean
  onNavigate?: () => void
}) {
  const tree = useNavigationTree(enabled)
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  if (!enabled) return null

  const toggle = (id: string, currentlyOpen: boolean) =>
    setExpanded(current => ({ ...current, [id]: !currentlyOpen }))

  if (tree.isPending) return <div className="px-3 py-4"><LoadingState className="p-0">Loading navigation…</LoadingState></div>
  if (tree.isError) return <div className="space-y-3 px-3 py-4">
    <Alert variant="destructive">{tree.error.message}</Alert>
    <Button type="button" variant="outline" size="xs" onClick={() => tree.refetch()}>Retry</Button>
  </div>
  if (!tree.data?.length) return <div className="px-3 py-4">
    <p role="status" className="border-border bg-muted text-muted-foreground">No navigation items available.</p>
  </div>

  return <nav aria-label="Main" className={cn(
    "flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3 py-4",
    collapsed && "md:space-y-2 md:px-2 md:group-hover/sidebar:space-y-5 md:group-hover/sidebar:px-3",
  )}>
    {tree.data.map(section => <div key={section.id}>
      <p className={cn(
        "mb-1.5 flex items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground",
        collapsed && "md:justify-center md:px-0 md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-3",
      )}>
        {collapsed && <span aria-hidden="true"
          className="hidden h-1 w-1 shrink-0 rounded-full bg-muted-foreground md:inline-block md:group-hover/sidebar:hidden" />}
        <span className={cn("whitespace-nowrap", collapsed && "md:hidden md:group-hover/sidebar:inline")}>
          {section.label}
        </span>
      </p>
      <ul className="space-y-0.5">
        {section.items.map(item => <SidebarItem key={item.id} item={item} depth={0} pathname={pathname}
          expanded={expanded} onToggle={toggle} onNavigate={onNavigate} collapsed={collapsed} />)}
      </ul>
    </div>)}
  </nav>
}
