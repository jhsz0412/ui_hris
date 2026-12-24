import { useMemo, useState, type FormEvent, type ReactNode } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import IconPicker from "@/features/navigation/components/IconPicker"
import Modal from "@/features/navigation/components/Modal"
import { createMenuItem, updateMenuItem } from "@/features/navigation/api/navigation-api"
import { navigationKeys } from "@/features/navigation/hooks/use-navigation"
import type {
  MenuItem,
  MenuSection,
  MenuType,
  NavigationOptions,
  PermissionMatchMode,
} from "@/features/navigation/schemas/navigation-schema"

const selectClass = "h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"

function FormGroup({ title, description, children }: {
  title: string
  description?: string
  children: ReactNode
}) {
  return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    <div>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {description && <p className="text-xs text-slate-500">{description}</p>}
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

  return <Modal title={title} onClose={onClose}>
    <form className="space-y-4" onSubmit={submit}>
      {protectedItem && <p role="status" className="flex items-start gap-2">
        <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0"/>
        <span>This is a system menu. Its code, type, route, visibility, and active state are protected.</span>
      </p>}

      <FormGroup title="Details" description="Name shown in the sidebar.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="item-code">Item code</label>
            <Input id="item-code" value={code} onChange={event => setCode(event.target.value)}
              disabled={protectedItem || save.isPending}/>
          </div>
          <div>
            <label htmlFor="item-label">Item label</label>
            <Input id="item-label" value={label} onChange={event => setLabel(event.target.value)}
              disabled={save.isPending}/>
          </div>
        </div>
        <div>
          <label htmlFor="item-description">Item description</label>
          <Input id="item-description" value={description} onChange={event => setDescription(event.target.value)}
            disabled={save.isPending}/>
        </div>
      </FormGroup>

      <FormGroup title="Placement" description="Choose where the item appears in the sidebar.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="item-section">Menu section</label>
            <select id="item-section" value={menuSectionId} disabled={save.isPending}
              onChange={event => { setMenuSectionId(event.target.value); setParentMenuItemId("") }}
              className={selectClass}>
              {!sections.length && <option value="">No sections</option>}
              {sections.map(section => <option key={section.id} value={section.id}>{section.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="item-parent">Parent menu</label>
            <select id="item-parent" value={parentMenuItemId} disabled={save.isPending}
              onChange={event => setParentMenuItemId(event.target.value)}
              className={selectClass}>
              <option value="">None (top level)</option>
              {parentOptions.map(parent => <option key={parent.id} value={parent.id}>{parent.label} ({parent.code})</option>)}
            </select>
          </div>
        </div>
        <div className="sm:w-1/2 sm:pr-2">
          <label htmlFor="item-sort">Sort order</label>
          <Input id="item-sort" type="number" min={0} value={sortOrder}
            onChange={event => setSortOrder(event.target.value)} disabled={save.isPending}/>
        </div>
      </FormGroup>

      <FormGroup title="Destination" description="Where the item goes when a user clicks it.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="item-type">Menu type</label>
            <select id="item-type" value={menuType} disabled={protectedItem || save.isPending}
              onChange={event => setMenuType(Number(event.target.value) as MenuType)}
              className={selectClass}>
              <option value={1}>Group</option>
              <option value={2}>Internal link</option>
              <option value={3}>External link</option>
            </select>
          </div>
          {menuType === 2 && <div>
            <label htmlFor="item-route">Internal route</label>
            <select id="item-route" value={route} disabled={protectedItem || save.isPending}
              onChange={event => setRoute(event.target.value)}
              className={selectClass}>
              <option value="">Select a registered route</option>
              {options.routes.map(path => <option key={path} value={path}>{path}</option>)}
            </select>
          </div>}
          {menuType === 3 && <div>
            <label htmlFor="item-external">External URL</label>
            <Input id="item-external" value={externalUrl} disabled={protectedItem || save.isPending}
              placeholder="https://example.org/page" onChange={event => setExternalUrl(event.target.value)}/>
          </div>}
        </div>
      </FormGroup>

      <FormGroup title="Appearance" description="Icon shown next to the item in the sidebar.">
        <IconPicker value={icon} onChange={setIcon}/>
      </FormGroup>

      <FormGroup title="Permissions" description="Choose who can see this item.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="item-match-mode">Permission match mode</label>
            <select id="item-match-mode" value={permissionMatchMode} disabled={save.isPending}
              onChange={event => setPermissionMatchMode(Number(event.target.value) as PermissionMatchMode)}
              className={selectClass}>
              <option value={1}>All selected permissions</option>
              <option value={2}>Any selected permission</option>
            </select>
          </div>
          <div>
            <label htmlFor="item-permission-search">Permission search</label>
            <Input id="item-permission-search" value={permissionSearch}
              onChange={event => setPermissionSearch(event.target.value)} placeholder="Filter permissions"/>
          </div>
        </div>
        <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2">
          {filteredPermissions.map(permission => <label key={permission.code}
            className="mb-0 flex items-start gap-2 rounded-md px-1.5 py-1 text-sm font-normal hover:bg-white">
            <input type="checkbox" checked={permissions.includes(permission.code)}
              aria-label={`Permission ${permission.code}`}
              onChange={() => togglePermission(permission.code)} disabled={save.isPending}/>
            <span>
              <span className="font-medium">{permission.code}</span>
              <span className="ml-1 text-xs text-slate-500">{permission.module} · {permission.name}</span>
            </span>
          </label>)}
          {!filteredPermissions.length && <p className="px-1.5 py-1 text-sm text-slate-500">No permissions match.</p>}
        </div>
        <p className="text-xs text-slate-600">{permissions.length} selected {permissions.length > 0 && `(${permissionMatchMode === 1 ? "all required" : "any required"})`}</p>
      </FormGroup>

      <FormGroup title="Visibility" description="Control how the item behaves for users.">
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <label className="mb-0 flex items-center gap-2 font-normal">
            <input type="checkbox" checked={isActive} disabled={protectedItem || save.isPending}
              onChange={event => setIsActive(event.target.checked)}/> Active
          </label>
          <label className="mb-0 flex items-center gap-2 font-normal">
            <input type="checkbox" checked={isVisible} disabled={protectedItem || save.isPending}
              onChange={event => setIsVisible(event.target.checked)}/> Visible
          </label>
          <label className="mb-0 flex items-center gap-2 font-normal">
            <input type="checkbox" checked={isSearchable} disabled={save.isPending}
              onChange={event => setIsSearchable(event.target.checked)}/> Searchable
          </label>
          {menuType !== 1 && <label className="mb-0 flex items-center gap-2 font-normal">
            <input type="checkbox" checked={openInNewTab} disabled={save.isPending}
              onChange={event => setOpenInNewTab(event.target.checked)}/> Open in new tab
          </label>}
        </div>
      </FormGroup>

      {save.error && <p role="alert">{save.error.message}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button type="submit" disabled={save.isPending || !sections.length}>
          {save.isPending ? "Saving…" : item ? "Save item" : "Create item"}
        </Button>
      </div>
    </form>
  </Modal>
}
