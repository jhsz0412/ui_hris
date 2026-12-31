import { DialogActions } from "@/components/ui/dialog-actions"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useMemo, useState, type FormEvent, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Lock } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { FormField, Label } from "@/components/ui/form-field"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import IconPicker from "@/features/navigation/components/IconPicker"
import Dialog from "@/components/ui/dialog"
import { createMenuItem, updateMenuItem } from "@/features/navigation/api/navigation-api"
import { navigationKeys } from "@/features/navigation/hooks/use-navigation"
import type {
  MenuItem,
  MenuSection,
  MenuType,
  NavigationOptions,
  PermissionMatchMode,
} from "@/features/navigation/schemas/navigation-schema"

function FormGroup({ title, description, children }: {
  title: string
  description?: string
  children: ReactNode
}) {
  return <section className="space-y-3 rounded-lg border border-border bg-card p-4">
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
    </div>
    {children}
  </section>
}

function isDescendant(candidateId: string, ancestorId: string | undefined, items: MenuItem[]): boolean {
  if (!ancestorId) return false
  let current: string | null = candidateId
  const seen = new Set<string>()
  while (current && !seen.has(current)) {
    if (current === ancestorId) return true
    seen.add(current)
    current = items.find(item => item.id === current)?.parentMenuItemId ?? null
  }
  return false
}

export default function MenuItemFormDialog({ item, defaultSectionId, sections, items, options, onClose }: {
  item?: MenuItem
  defaultSectionId?: string
  sections: MenuSection[]
  items: MenuItem[]
  options: NavigationOptions
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const protectedItem = item?.isSystem ?? false
  const [code, setCode] = useState(item?.code ?? "")
  const [label, setLabel] = useState(item?.label ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [menuSectionId, setMenuSectionId] = useState(item?.menuSectionId ?? defaultSectionId ?? sections[0]?.id ?? "")
  const [parentMenuItemId, setParentMenuItemId] = useState(item?.parentMenuItemId ?? "")
  const [menuType, setMenuType] = useState<MenuType>(item?.menuType ?? 2)
  const [icon, setIcon] = useState(item?.icon ?? "LayoutDashboard")
  const [route, setRoute] = useState(item?.route ?? "")
  const [externalUrl, setExternalUrl] = useState(item?.externalUrl ?? "")
  const [permissionMatchMode, setPermissionMatchMode] = useState<PermissionMatchMode>(item?.permissionMatchMode ?? 1)
  const [permissions, setPermissions] = useState<string[]>(item?.permissions ?? [])
  const [permissionSearch, setPermissionSearch] = useState("")
  const [sortOrder, setSortOrder] = useState(String(item?.sortOrder ?? 10))
  const [isActive, setIsActive] = useState(item?.isActive ?? true)
  const [isVisible, setIsVisible] = useState(item?.isVisible ?? true)
  const [isSearchable, setIsSearchable] = useState(item?.isSearchable ?? true)
  const [openInNewTab, setOpenInNewTab] = useState(item?.openInNewTab ?? false)
  const title = item ? "Edit menu item" : "New menu item"

  const parentOptions = useMemo(() => items.filter(candidate =>
    candidate.menuSectionId === menuSectionId && candidate.menuType === 1 &&
    candidate.id !== item?.id && !isDescendant(candidate.id, item?.id, items)), [items, menuSectionId, item?.id])

  const activePermissions = useMemo(() => options.permissions.filter(permission => permission.isActive), [options.permissions])
  const filteredPermissions = useMemo(() => {
    const term = permissionSearch.trim().toLowerCase()
    if (!term) return activePermissions
    return activePermissions.filter(permission =>
      [permission.code, permission.name, permission.module].some(value => value.toLowerCase().includes(term)))
  }, [activePermissions, permissionSearch])

  const save = useMutation({
    mutationFn: () => {
      const order = Number(sortOrder)
      if (!code.trim() || !label.trim()) throw new Error("Item code and label are required.")
      if (!menuSectionId) throw new Error("Select a menu section.")
      if (!icon.trim()) throw new Error("Select an icon.")
      if (!Number.isInteger(order) || order < 0) throw new Error("Sort order must be a non-negative whole number.")
      if (menuType === 2 && !route) throw new Error("Select an internal route.")
      if (menuType === 3 && !externalUrl.trim()) throw new Error("Enter an external URL.")
      const values = {
        code: code.trim(),
        label: label.trim(),
        description: description.trim() || null,
        menuSectionId,
        parentMenuItemId: parentMenuItemId || null,
        icon: icon.trim(),
        route: menuType === 2 ? route : null,
        externalUrl: menuType === 3 ? externalUrl.trim() : null,
        menuType,
        permissionMatchMode,
        permissions,
        sortOrder: order,
        isActive,
        isVisible,
        isSearchable,
        openInNewTab: menuType === 1 ? false : openInNewTab,
        ...(item ? { rowVersion: item.rowVersion } : {}),
      }
      return item ? updateMenuItem(item.id, values) : createMenuItem(values)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: navigationKeys.all })
      onClose()
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate()
  }

  function togglePermission(permissionCode: string) {
    setPermissions(current => current.includes(permissionCode)
      ? current.filter(codeValue => codeValue !== permissionCode)
      : [...current, permissionCode])
  }

  return <Dialog title={title} description={item ? "Update menu item details." : "Create a new sidebar menu item."} onClose={onClose}>
    <form className="space-y-4" onSubmit={submit}>
      {protectedItem && <Alert variant="info" role="status" className="flex items-start gap-2 p-3">
        <span className="mt-0.5 shrink-0"><Lock size={15} aria-hidden="true"/></span>
        <span>This is a system menu. Its code, type, route, visibility, and active state are protected.</span>
      </Alert>}

      <FormGroup title="Details" description="Name shown in the sidebar.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Item code" htmlFor="item-code">
            <Input id="item-code" value={code} onChange={event => setCode(event.target.value)}
              disabled={protectedItem || save.isPending}/>
          </FormField>
          <FormField label="Item label" htmlFor="item-label">
            <Input id="item-label" value={label} onChange={event => setLabel(event.target.value)}
              disabled={save.isPending}/>
          </FormField>
        </div>
        <FormField label="Item description" htmlFor="item-description">
          <Input id="item-description" value={description} onChange={event => setDescription(event.target.value)}
            disabled={save.isPending}/>
        </FormField>
      </FormGroup>

      <FormGroup title="Placement" description="Choose where the item appears in the sidebar.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Menu section" htmlFor="item-section">
            <SearchableSelect id="item-section" value={menuSectionId} disabled={save.isPending}
              onValueChange={nextValue => { setMenuSectionId(nextValue); setParentMenuItemId("") }}
              placeholder="Select section"
              options={[
                ...(!sections.length ? [{ value: "", label: "No sections" }] : []),
                ...sections.map(section => ({ value: section.id, label: section.label })),
              ]} />
          </FormField>
          <FormField label="Parent menu" htmlFor="item-parent">
            <SearchableSelect id="item-parent" value={parentMenuItemId} disabled={save.isPending}
              onValueChange={nextValue => setParentMenuItemId(nextValue)} placeholder="None (top level)"
              options={parentOptions.map(parent => ({ value: parent.id, label: `${parent.label} (${parent.code})` }))} />
          </FormField>
        </div>
        <div className="sm:w-1/2 sm:pr-2">
          <FormField label="Sort order" htmlFor="item-sort">
            <Input id="item-sort" type="number" min={0} value={sortOrder}
              onChange={event => setSortOrder(event.target.value)} disabled={save.isPending}/>
          </FormField>
        </div>
      </FormGroup>

      <FormGroup title="Destination" description="Where the item goes when a user clicks it.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Menu type" htmlFor="item-type">
            <Select id="item-type" value={menuType} disabled={protectedItem || save.isPending}
              onChange={event => setMenuType(Number(event.target.value) as MenuType)}>
              <option value={1}>Group</option>
              <option value={2}>Internal link</option>
              <option value={3}>External link</option>
            </Select>
          </FormField>
          {menuType === 2 && <FormField label="Internal route" htmlFor="item-route">
            <SearchableSelect id="item-route" value={route} disabled={protectedItem || save.isPending}
              onValueChange={nextValue => setRoute(nextValue)} placeholder="Select a registered route"
              options={options.routes.map(path => ({ value: path, label: path }))} />
          </FormField>}
          {menuType === 3 && <FormField label="External URL" htmlFor="item-external">
            <Input id="item-external" value={externalUrl} disabled={protectedItem || save.isPending}
              placeholder="https://example.org/page" onChange={event => setExternalUrl(event.target.value)}/>
          </FormField>}
        </div>
      </FormGroup>

      <FormGroup title="Appearance" description="Icon shown next to the item in the sidebar.">
        <IconPicker value={icon} onChange={setIcon}/>
      </FormGroup>

      <FormGroup title="Permissions" description="Choose who can see this item.">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Permission match mode" htmlFor="item-match-mode">
            <Select id="item-match-mode" value={permissionMatchMode} disabled={save.isPending}
              onChange={event => setPermissionMatchMode(Number(event.target.value) as PermissionMatchMode)}>
              <option value={1}>All selected permissions</option>
              <option value={2}>Any selected permission</option>
            </Select>
          </FormField>
          <FormField label="Permission search" htmlFor="item-permission-search">
            <SearchInput id="item-permission-search" label="Permission search" value={permissionSearch}
              onChange={setPermissionSearch} placeholder="Filter permissions" inputClassName="h-8"/>
          </FormField>
        </div>
        <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border bg-muted/60 p-2">
          {filteredPermissions.map(permission => <Label key={permission.code}
            className="mb-0 flex items-start gap-2 rounded-md px-1.5 py-1 text-sm font-normal hover:bg-card">
            <Checkbox className="mt-0.5" checked={permissions.includes(permission.code)}
              aria-label={`Permission ${permission.code}`}
              onChange={() => togglePermission(permission.code)} disabled={save.isPending}/>
            <span className="min-w-0">
              <span className="block break-words font-medium text-foreground">{permission.code}</span>
              <span className="text-xs text-muted-foreground">{permission.module} · {permission.name}</span>
            </span>
          </Label>)}
          {!filteredPermissions.length && <p className="px-1.5 py-1 text-sm text-muted-foreground">No permissions match.</p>}
        </div>
        <p className="text-xs text-muted-foreground">{permissions.length} selected {permissions.length > 0 && `(${permissionMatchMode === 1 ? "all required" : "any required"})`}</p>
      </FormGroup>

      <FormGroup title="Visibility" description="Control how the item behaves for users.">
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Label htmlFor="item-active" className="mb-0 flex items-center gap-2 font-normal">
            <Checkbox id="item-active" checked={isActive} disabled={protectedItem || save.isPending}
              onChange={event => setIsActive(event.target.checked)}/> Active
          </Label>
          <Label htmlFor="item-visible" className="mb-0 flex items-center gap-2 font-normal">
            <Checkbox id="item-visible" checked={isVisible} disabled={protectedItem || save.isPending}
              onChange={event => setIsVisible(event.target.checked)}/> Visible
          </Label>
          <Label htmlFor="item-searchable" className="mb-0 flex items-center gap-2 font-normal">
            <Checkbox id="item-searchable" checked={isSearchable} disabled={save.isPending}
              onChange={event => setIsSearchable(event.target.checked)}/> Searchable
          </Label>
          {menuType !== 1 && <Label htmlFor="item-new-tab" className="mb-0 flex items-center gap-2 font-normal">
            <Checkbox id="item-new-tab" checked={openInNewTab} disabled={save.isPending}
              onChange={event => setOpenInNewTab(event.target.checked)}/> Open in new tab
          </Label>}
        </div>
      </FormGroup>

      {save.error && <Alert variant="destructive">{save.error.message}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button type="submit" disabled={save.isPending || !sections.length}>
          {save.isPending ? "Saving…" : item ? "Save item" : "Create item"}
        </Button>
      </DialogActions>
    </form>
  </Dialog>
}
