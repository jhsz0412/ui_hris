import { ExternalLink } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import DynamicIcon from "@/features/navigation/components/DynamicIcon"
import type { NavigationTreeItem, NavigationTreeSection } from "@/features/navigation/schemas/navigation-schema"

function PreviewItem({ item, depth }: { item: NavigationTreeItem; depth: number }) {
  const route = item.menuType === 2 ? item.route : item.menuType === 3 ? item.externalUrl : null
  return <li>
    <div className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-surface-hover"
      style={{ paddingLeft: 8 + depth * 18 }}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <DynamicIcon name={item.icon} size={15}/>
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-foreground">{item.label}</p>
        <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
          {item.menuType === 1 ? `Group · ${item.children.length} ${item.children.length === 1 ? "item" : "items"}` : route ?? "No destination"}
          {item.menuType === 3 && <ExternalLink size={11} aria-hidden="true"/>}
        </p>
      </div>
      {!item.isSearchable && <Badge variant="muted" className="shrink-0 text-[10px]">Not searchable</Badge>}
    </div>
    {item.children.length > 0 && <ul className="ml-4 border-l border-border pl-1">
      {item.children.map(child => <PreviewItem key={child.id} item={child} depth={depth + 1}/>)}
    </ul>}
  </li>
}

export default function PreviewTree({ sections }: { sections: NavigationTreeSection[] }) {
  if (!sections.length) return <p role="status">No menu items are visible for this preview.</p>
  return <div className="space-y-4">
    {sections.map(section => <section key={section.id} aria-label={`Preview section ${section.label}`}>
      <div className="mb-1.5 flex items-center gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {section.label}
        </h3>
        <Badge variant="muted" className="text-[10px]">
          {section.items.length} {section.items.length === 1 ? "item" : "items"}
        </Badge>
      </div>
      <ul className="rounded-lg border border-border bg-card p-1">
        {section.items.map(item => <PreviewItem key={item.id} item={item} depth={0}/>)}
      </ul>
    </section>)}
  </div>
}
