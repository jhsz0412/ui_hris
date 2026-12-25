import { useState, type DragEvent, type KeyboardEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import {
  ChevronRight,
  GripVertical,
  Info,
  Layers,
  ListTree,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchInput } from "@/components/ui/search-input"
import { cn } from "@/lib/utils"
import { usePermission } from "@/features/auth/hooks/use-account"
import AuditPanel from "@/features/navigation/components/AuditPanel"
import DynamicIcon from "@/features/navigation/components/DynamicIcon"
import MenuItemFormDialog from "@/features/navigation/components/MenuItemFormDialog"
import Dialog from "@/components/ui/dialog"
import PreviewPanel from "@/features/navigation/components/PreviewPanel"
import SectionFormDialog from "@/features/navigation/components/SectionFormDialog"
import { Badge } from "@/components/ui/badge"
import {
  deleteMenuItem,
  deleteMenuSection,
  reorderMenuItems,
  reorderMenuSections,
} from "@/features/navigation/api/navigation-api"
import {
  navigationKeys,
  useNavigationItems,
  useNavigationOptions,
  useNavigationSections,
} from "@/features/navigation/hooks/use-navigation"
import type {
  MenuItem,
  MenuItemPositionInput,
  MenuSection,
} from "@/features/navigation/schemas/navigation-schema"

type Tab = "structure" | "preview" | "audit"
type Position = Pick<MenuItem, "menuSectionId" | "parentMenuItemId" | "sortOrder">
type PendingDelete =
  | { kind: "section"; section: MenuSection }
  | { kind: "item"; item: MenuItem }

const byOrder = (a: { sortOrder: number; label: string }, b: { sortOrder: number; label: string }) =>
  a.sortOrder - b.sortOrder || a.label.localeCompare(b.label)

function containerKey(menuSectionId: string, parentMenuItemId: string | null) {
  return `${menuSectionId}|${parentMenuItemId ?? ""}`
}

function collectSubtree(rootId: string, items: MenuItem[]): string[] {
  const result = [rootId]
  const seen = new Set(result)
  const queue = [rootId]
  while (queue.length) {
    const parentId = queue.shift()!
    for (const item of items) {
      if (item.parentMenuItemId === parentId && !seen.has(item.id)) {
        seen.add(item.id)
        result.push(item.id)
        queue.push(item.id)
      }
    }
  }
  return result
}

function ConfirmDeleteDialog({ pending, busy, onCancel, onConfirm }: {
  pending: PendingDelete
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const label = pending.kind === "section" ? pending.section.label : pending.item.label
  const title = pending.kind === "section" ? "Delete section" : "Delete menu item"
  const detail = pending.kind === "section"
    ? "All items in this section are removed too."
    : "This menu item is removed from the sidebar."
  return <Dialog title={title} description={detail} onClose={onCancel} size="sm">
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Delete <span className="font-semibold text-foreground">{label}</span>?
      </p>
      <p className="text-sm text-muted-foreground">{detail} This action cannot be undone.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete"}
        </Button>
      </div>
    </div>
  </Dialog>
}

type ItemRowProps = {
  item: MenuItem
  depth: number
  allItems: MenuItem[]
  canManage: boolean
  collapsed: Record<string, boolean>
  onToggleCollapse: (id: string) => void
  onEdit: (item: MenuItem) => void
  onDelete: (item: MenuItem) => void
  draggedItemId: string | null
  setDraggedItemId: (id: string | null) => void
  onDropOnItem: (dragId: string, target: MenuItem) => void
  visibleIds: Set<string> | null
}

function ItemRow({ item, depth, allItems, canManage, collapsed, onToggleCollapse, onEdit, onDelete,
  draggedItemId, setDraggedItemId, onDropOnItem, visibleIds }: ItemRowProps) {
  const [showDetails, setShowDetails] = useState(false)
  const children = allItems
    .filter(child => child.parentMenuItemId === item.id && (!visibleIds || visibleIds.has(child.id)))
    .sort(byOrder)
  const isOpen = !collapsed[item.id]
  const hasChildren = allItems.some(child => child.parentMenuItemId === item.id)

  const dragStart = (event: DragEvent) => {
    if (!canManage) {
      event.preventDefault()
      return
    }
    event.dataTransfer?.setData("text/plain", item.id)
    setDraggedItemId(item.id)
  }
  const drop = (event: DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    if (draggedItemId) onDropOnItem(draggedItemId, item)
  }

  const subtitle = item.menuType === 1
    ? `Group · ${children.length} ${children.length === 1 ? "item" : "items"}`
    : item.menuType === 2
      ? item.route ?? "No route set"
      : item.externalUrl ?? "No URL set"
  const permissionText = item.permissions.length
    ? item.permissions.join(item.permissionMatchMode === 1 ? " + " : " / ")
    : "No permission rule"

  return <li>
    <div draggable={canManage} onDragStart={dragStart}
      onDragEnd={() => setDraggedItemId(null)}
      onDragOver={event => { if (draggedItemId) event.preventDefault() }}
      onDrop={drop}
      style={{ marginLeft: depth * 22 }}
      className="group/item">
      <div className={cn(
        "flex items-center gap-2 rounded-lg border border-border bg-card px-2 py-1.5 transition",
        draggedItemId === item.id
          ? "border-primary/60 opacity-60 shadow-sm"
          : "hover:border-input hover:shadow-sm",
      )}>
        {canManage && <GripVertical size={15} aria-hidden="true"
          className="shrink-0 cursor-grab text-muted-foreground transition-colors group-hover/item:text-foreground"/>}
        {hasChildren
          ? <button type="button" onClick={() => onToggleCollapse(item.id)}
              aria-label={isOpen ? `Collapse ${item.label}` : `Expand ${item.label}`}
              aria-expanded={isOpen}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground">
              <ChevronRight size={15} aria-hidden="true" className={cn("transition-transform", isOpen && "rotate-90")}/>
            </button>
          : <span aria-hidden="true" className="w-1 shrink-0"/>}
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <DynamicIcon name={item.icon} size={15}/>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-medium text-foreground">{item.label}</span>
            {item.isSystem && <span title="System menu" aria-label="System menu" className="text-muted-foreground">
              <Lock size={11} aria-hidden="true"/>
            </span>}
            {!item.isActive && <Badge variant="destructive" className="text-[10px] px-1.5 py-0.5">Inactive</Badge>}
            {!item.isVisible && <Badge variant="warning" className="text-[10px] px-1.5 py-0.5">Hidden</Badge>}
          </div>
          <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:bg-surface-hover hover:text-foreground"
            aria-label={showDetails ? `Hide details for ${item.label}` : `Show details for ${item.label}`}
            aria-expanded={showDetails}
            onClick={() => setShowDetails(current => !current)}>
            <Info size={14}/>
          </Button>
          {canManage && <>
            <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              aria-label={`Edit item ${item.label}`} title="Edit item" onClick={() => onEdit(item)}>
              <Pencil size={14}/>
            </Button>
            <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Delete item ${item.label}`} title={item.isSystem ? "System menus cannot be deleted." : "Delete item"}
              disabled={item.isSystem} onClick={() => onDelete(item)}>
              <Trash2 size={14}/>
            </Button>
          </>}
        </div>
      </div>
      {showDetails && <dl className="ml-9 mt-1 grid gap-x-4 gap-y-1.5 rounded-lg bg-muted p-2 text-[11px] text-muted-foreground sm:grid-cols-3">
        <div>
          <dt className="font-medium text-muted-foreground/80">Code</dt>
          <dd className="font-mono">{item.code}</dd>
        </div>
        <div>
          <dt className="font-medium text-muted-foreground/80">Order</dt>
          <dd>{item.sortOrder}</dd>
        </div>
        <div>
          <dt className="font-medium text-muted-foreground/80">Permissions</dt>
          <dd className="break-words">{permissionText}</dd>
        </div>
      </dl>}
    </div>
    {hasChildren && isOpen && <ul className="ml-[10px] mt-1.5 space-y-1.5 border-l border-border pl-2">
      {children.map(child => <ItemRow key={child.id} item={child} depth={depth + 1} allItems={allItems}
        canManage={canManage} collapsed={collapsed} onToggleCollapse={onToggleCollapse} onEdit={onEdit}
        onDelete={onDelete} draggedItemId={draggedItemId} setDraggedItemId={setDraggedItemId}
        onDropOnItem={onDropOnItem} visibleIds={visibleIds}/>)}
    </ul>}
  </li>
}

export default function NavigationMenusPage() {
  const canRead = usePermission("navigation.menus.read")
  const canManageItems = usePermission("navigation.menus.manage")
  const canManageSections = usePermission("navigation.sections.manage")
  const canPreview = usePermission("navigation.preview.read")
  const canAudit = usePermission("navigation.audit.read")
  const queryClient = useQueryClient()
  const sectionsQuery = useNavigationSections(canRead)
  const itemsQuery = useNavigationItems(canRead)
  const optionsQuery = useNavigationOptions(canRead)
  const [tab, setTab] = useState<Tab>("structure")
  const [actionError, setActionError] = useState("")
  const [search, setSearch] = useState("")
  const [sectionDialog, setSectionDialog] = useState<{ section?: MenuSection } | null>(null)
  const [itemDialog, setItemDialog] = useState<{ item?: MenuItem; sectionId?: string } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null)
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null)

  const refresh = () => queryClient.invalidateQueries({ queryKey: navigationKeys.all })
  const onError = (error: Error) => setActionError(error.message)
  const removeSection = useMutation({
    mutationFn: deleteMenuSection,
    onSuccess: refresh,
    onError,
  })
  const removeItem = useMutation({
    mutationFn: deleteMenuItem,
    onSuccess: refresh,
    onError,
  })
  const reorderSections = useMutation({
    mutationFn: reorderMenuSections,
    onSuccess: refresh,
    onError,
  })
  const reorderItems = useMutation({
    mutationFn: reorderMenuItems,
    onSuccess: refresh,
    onError,
  })

  if (!canRead) return <Alert variant="destructive">You do not have access to this page.</Alert>

  if (sectionsQuery.isPending || itemsQuery.isPending || optionsQuery.isPending)
    return <p role="status">Loading navigation configuration…</p>

  if (sectionsQuery.isError || itemsQuery.isError || optionsQuery.isError) {
    const message = sectionsQuery.error?.message || itemsQuery.error?.message || optionsQuery.error?.message ||
      "Unable to load navigation configuration."
    return <div className="space-y-3">
      <Alert variant="destructive">{message}</Alert>
      <Button type="button" variant="outline" onClick={() => {
        void sectionsQuery.refetch(); void itemsQuery.refetch(); void optionsQuery.refetch()
      }}>Retry</Button>
    </div>
  }

  const sections = [...sectionsQuery.data].sort(byOrder)
  const items = itemsQuery.data
  const options = optionsQuery.data
  const busy = removeSection.isPending || removeItem.isPending || reorderSections.isPending || reorderItems.isPending
  const attentionCount = items.filter(item => !item.isActive || !item.isVisible).length

  let visibleIds: Set<string> | null = null
  const term = search.trim().toLowerCase()
  const sectionMatches = (section: MenuSection) =>
    [section.label, section.code].some(value => value.toLowerCase().includes(term))
  const itemMatches = (item: MenuItem) =>
    [item.label, item.code, item.route ?? "", item.externalUrl ?? ""].some(value => value.toLowerCase().includes(term))
  if (term) {
    const matched = new Set<string>()
    for (const section of sections) {
      if (sectionMatches(section))
        for (const item of items) if (item.menuSectionId === section.id) matched.add(item.id)
    }
    for (const item of items) if (itemMatches(item)) matched.add(item.id)
    for (const item of items) {
      if (!matched.has(item.id)) continue
      let parentId = item.parentMenuItemId
      const seen = new Set<string>()
      while (parentId && !seen.has(parentId)) {
        seen.add(parentId)
        matched.add(parentId)
        parentId = items.find(parent => parent.id === parentId)?.parentMenuItemId ?? null
      }
    }
    visibleIds = matched
  }
  const sectionsToShow = visibleIds
    ? sections.filter(section => sectionMatches(section) ||
      items.some(item => item.menuSectionId === section.id && visibleIds!.has(item.id)))
    : sections

  function requestDeleteSection(section: MenuSection) {
    setActionError("")
    setPendingDelete({ kind: "section", section })
  }

  function requestDeleteItem(item: MenuItem) {
    setActionError("")
    setPendingDelete({ kind: "item", item })
  }

  function handleConfirmDelete() {
    if (!pendingDelete) return
    const close = () => setPendingDelete(null)
    if (pendingDelete.kind === "section")
      removeSection.mutate(pendingDelete.section.id, { onSuccess: close, onError: close })
    else
      removeItem.mutate(pendingDelete.item.id, { onSuccess: close, onError: close })
  }

  function handleSectionDrop(targetId: string) {
    const dragId = draggedSectionId
    setDraggedSectionId(null)
    if (!dragId || dragId === targetId) return
    const ids = sections.map(section => section.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(targetId)
    if (from < 0 || to < 0) return
    ids.splice(to, 0, ids.splice(from, 1)[0])
    setActionError("")
    reorderSections.mutate(ids)
  }

  function handleDropOnItem(dragId: string, target: MenuItem) {
    setDraggedItemId(null)
    if (dragId === target.id) return
    const drag = items.find(item => item.id === dragId)
    if (!drag) return
    const subtree = collectSubtree(drag.id, items)
    let parentId: string | null
    let beforeItemId: string | undefined
    if (target.menuType === 1) {
      parentId = target.id
      beforeItemId = undefined
    } else {
      parentId = target.parentMenuItemId
      beforeItemId = target.id
    }
    if (parentId && subtree.includes(parentId)) {
      setActionError("A menu item cannot be moved inside itself.")
      return
    }
    moveItem(drag, target.menuSectionId, parentId, beforeItemId)
  }

  function handleDropOnSection(sectionId: string) {
    const dragId = draggedItemId
    setDraggedItemId(null)
    if (dragId) {
      const drag = items.find(item => item.id === dragId)
      if (drag) moveItem(drag, sectionId, null, undefined)
      return
    }
    if (draggedSectionId) handleSectionDrop(sectionId)
  }

  function moveItem(drag: MenuItem, targetSectionId: string, targetParentId: string | null,
    beforeItemId: string | undefined) {
    const subtree = collectSubtree(drag.id, items)
    if (targetParentId && subtree.includes(targetParentId)) {
      setActionError("A menu item cannot be moved inside itself.")
      return
    }
    const parent = targetParentId ? items.find(item => item.id === targetParentId) : null
    if (targetParentId && (!parent || parent.menuType !== 1 || parent.menuSectionId !== targetSectionId)) {
      setActionError("Items can only be nested under a group in the same section.")
      return
    }

    const positions = new Map<string, Position>()
    for (const item of items) {
      positions.set(item.id, {
        menuSectionId: item.menuSectionId,
        parentMenuItemId: item.parentMenuItemId,
        sortOrder: item.sortOrder,
      })
    }

    if (drag.menuSectionId !== targetSectionId) {
      for (const id of subtree) {
        const position = positions.get(id)
        if (position) position.menuSectionId = targetSectionId
      }
    }
    const moved = positions.get(drag.id)!
    moved.menuSectionId = targetSectionId
    moved.parentMenuItemId = targetParentId

    const oldKey = containerKey(drag.menuSectionId, drag.parentMenuItemId)
    const newKey = containerKey(targetSectionId, targetParentId)

    if (oldKey !== newKey) {
      const remainingOld = items.filter(item => item.id !== drag.id &&
        containerKey(item.menuSectionId, item.parentMenuItemId) === oldKey).sort(byOrder)
      remainingOld.forEach((item, index) => { positions.get(item.id)!.sortOrder = (index + 1) * 10 })
    }

    const targetContainer = items.filter(item => item.id !== drag.id &&
      containerKey(item.menuSectionId, item.parentMenuItemId) === newKey).sort(byOrder)
    let insertAt = beforeItemId ? targetContainer.findIndex(item => item.id === beforeItemId) : -1
    if (insertAt < 0) insertAt = targetContainer.length
    const ordered = [...targetContainer.slice(0, insertAt), drag, ...targetContainer.slice(insertAt)]
    ordered.forEach((item, index) => { positions.get(item.id)!.sortOrder = (index + 1) * 10 })

    const payload: MenuItemPositionInput[] = items.map(item => ({ id: item.id, ...positions.get(item.id)! }))
    setActionError("")
    reorderItems.mutate(payload)
  }

  const dragOver = (event: DragEvent) => {
    if (draggedItemId || draggedSectionId) event.preventDefault()
  }
  const dropOnSection = (event: DragEvent, sectionId: string) => {
    event.preventDefault()
    handleDropOnSection(sectionId)
  }

  const tabs: [Tab, string][] = [
    ["structure", "Structure"],
    ...(canPreview ? [["preview", "Preview"]] as [Tab, string][] : []),
    ...(canAudit ? [["audit", "Audit history"]] as [Tab, string][] : []),
  ]

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = tabs.findIndex(([value]) => value === tab)
    if (index < 0) return
    let next: number
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length
    else if (event.key === "Home") next = 0
    else if (event.key === "End") next = tabs.length - 1
    else return
    event.preventDefault()
    setTab(tabs[next][0])
    document.getElementById(`navigation-tab-${tabs[next][0]}`)?.focus()
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <ListTree size={18} aria-hidden="true"/>
          </span>
          <h1>Menu Items Management</h1>
        </div>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Organize the sidebar sections, items, and permissions shown to your users.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
          <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
            {sections.length} {sections.length === 1 ? "section" : "sections"}
          </span>
          <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
            {items.length} {items.length === 1 ? "item" : "items"}
          </span>
          {attentionCount > 0 && <span className="rounded-full bg-warning-subtle px-2.5 py-1 text-warning-subtle-foreground">
            {attentionCount} inactive or hidden
          </span>}
        </div>
      </div>
      {tab === "structure" && <div className="flex flex-wrap gap-2">
        {canManageSections && <Button type="button" variant="outline" onClick={() => { setActionError(""); setSectionDialog({}) }}>
          <Plus size={16}/> New section
        </Button>}
        {canManageItems && <Button type="button" disabled={!sections.length}
          onClick={() => { setActionError(""); setItemDialog({ sectionId: sections[0]?.id }) }}>
          <Plus size={16}/> New item
        </Button>}
      </div>}
    </div>

    <div role="tablist" aria-label="Navigation workspace" onKeyDown={handleTabKeyDown}
      className="inline-flex flex-wrap gap-1 rounded-xl bg-muted p-1">
      {tabs.map(([value, label]) =>
        <button key={value} type="button" role="tab" id={`navigation-tab-${value}`}
          aria-selected={tab === value} aria-controls={`navigation-panel-${value}`}
          tabIndex={tab === value ? 0 : -1}
          onClick={() => setTab(value)}
          className={cn("rounded-lg px-4 py-1.5 text-sm font-medium transition-colors",
            tab === value ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>
          {label}
        </button>)}
    </div>

    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {tab === "structure" && <div role="tabpanel" id="navigation-panel-structure" aria-labelledby="navigation-tab-structure" className="space-y-4">
      {!canManageItems && !canManageSections && <p role="status">
        You have read-only access to navigation configuration.
      </p>}

      {sections.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput className="w-full max-w-xs" label="Search menus"
          placeholder="Search items, routes, or sections" value={search} onChange={setSearch} inputClassName="h-8"/>
        {canManageItems && <p className="text-xs text-muted-foreground">
          Drag to reorder. Drop on a group to nest an item.
        </p>}
      </div>}

      {!sections.length && <EmptyState
        icon={<Layers size={20} aria-hidden="true"/>}
        title="No menu sections configured yet."
        description="Create a section to group your sidebar items."
        action={canManageSections && <Button type="button" onClick={() => setSectionDialog({})}>Create the first section</Button>}
      />}

      {sections.length > 0 && !sectionsToShow.length && <EmptyState
        title={`No menus match “${search.trim()}”.`}
        description="Try adjusting your search terms."
      />}

      <div className="space-y-4">
        {sectionsToShow.map(section => {
          const sectionItems = items.filter(item => item.menuSectionId === section.id)
          const roots = sectionItems
            .filter(item => item.parentMenuItemId == null && (!visibleIds || visibleIds.has(item.id)))
            .sort(byOrder)
          const count = sectionItems.length
          return <section key={section.id} aria-label={`Menu section ${section.label}`}
            onDragOver={dragOver} onDrop={event => dropOnSection(event, section.id)}
            className={cn("overflow-hidden rounded-xl border border-border bg-card shadow-sm transition",
              draggedSectionId === section.id && "opacity-60")}>
            <header className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/60 px-3 py-2.5 sm:px-4">
              <div className="flex min-w-0 flex-1 items-center gap-2"
                draggable={canManageSections}
                onDragStart={event => {
                  if (!canManageSections) return
                  event.dataTransfer?.setData("text/plain", section.id)
                  setDraggedSectionId(section.id)
                }}
                onDragEnd={() => setDraggedSectionId(null)}>
                {canManageSections && <GripVertical size={16} aria-hidden="true" className="shrink-0 cursor-grab text-muted-foreground"/>}
                <h2 className="truncate text-base font-semibold text-foreground">{section.label}</h2>
                {!section.isActive && <Badge variant="destructive" className="text-[11px] px-2 py-0.5">Inactive</Badge>}
                <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {count} {count === 1 ? "item" : "items"}
                </span>
              </div>
              {canManageSections && <div className="flex shrink-0 items-center gap-0.5">
                <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  aria-label={`Edit section ${section.label}`} title="Edit section"
                  onClick={() => { setActionError(""); setSectionDialog({ section }) }}>
                  <Pencil size={14}/>
                </Button>
                <Button type="button" variant="ghost" size="icon-xs" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`Delete section ${section.label}`} title="Delete section"
                  disabled={busy} onClick={() => requestDeleteSection(section)}>
                  <Trash2 size={14}/>
                </Button>
              </div>}
            </header>
            {section.description && <p className="border-b border-border px-4 py-2 text-xs text-muted-foreground">
              {section.description}
            </p>}
            {roots.length
              ? <ul className="space-y-1.5 p-3 sm:p-4">
                {roots.map(item => <ItemRow key={item.id} item={item} depth={0} allItems={items}
                  canManage={canManageItems} collapsed={collapsed}
                  onToggleCollapse={id => setCollapsed(current => ({ ...current, [id]: !current[id] }))}
                  onEdit={target => { setActionError(""); setItemDialog({ item: target }) }}
                  onDelete={requestDeleteItem} draggedItemId={draggedItemId}
                  setDraggedItemId={setDraggedItemId} onDropOnItem={handleDropOnItem}
                  visibleIds={visibleIds}/>)}
              </ul>
              : <p role="status" className="m-3 text-sm sm:m-4">No menu items in this section.</p>}
          </section>
        })}
      </div>
    </div>}

    {tab === "preview" && canPreview && <div role="tabpanel" id="navigation-panel-preview" aria-labelledby="navigation-tab-preview">
      <PreviewPanel options={options} canPreview={canPreview}/>
    </div>}
    {tab === "audit" && canAudit && <div role="tabpanel" id="navigation-panel-audit" aria-labelledby="navigation-tab-audit">
      <AuditPanel canAudit={canAudit}/>
    </div>}

    {sectionDialog && <SectionFormDialog section={sectionDialog.section} onClose={() => setSectionDialog(null)}/>}
    {itemDialog && canManageItems && <MenuItemFormDialog key={itemDialog.item?.id ?? itemDialog.sectionId ?? "new"}
      item={itemDialog.item} defaultSectionId={itemDialog.sectionId} sections={sections} items={items}
      options={options} onClose={() => setItemDialog(null)}/>}
    {pendingDelete && <ConfirmDeleteDialog pending={pendingDelete} busy={busy}
      onCancel={() => setPendingDelete(null)} onConfirm={handleConfirmDelete}/>}
  </div>
}
