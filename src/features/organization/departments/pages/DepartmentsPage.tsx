import { useMemo, useState } from "react"
import {
  Building2,
  ChevronRight,
  Info,
  List,
  ListTree,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Trash2,
} from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { usePermission } from "@/features/auth/hooks/use-account"
import DepartmentDetailsDialog from "@/features/organization/departments/components/DepartmentDetailsDialog"
import DepartmentFormDialog from "@/features/organization/departments/components/DepartmentFormDialog"
import {
  useDeleteDepartment,
  useDepartments,
  useDepartmentStatus,
} from "@/features/organization/departments/hooks/use-departments"
import type { Department } from "@/features/organization/departments/schemas/department-schema"

type ViewMode = "hierarchy" | "list"
type StatusFilter = "all" | "active" | "inactive"

const byOrder = (a: Department, b: Department) =>
  a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)

function buildTree(departments: Department[]) {
  const byId = new Map(departments.map(department => [department.id, department]))
  const childrenByParent = new Map<string, Department[]>()
  const roots: Department[] = []

  for (const department of departments) {
    const parentId = department.parentDepartmentId
    if (parentId && parentId !== department.id && byId.has(parentId)) {
      const list = childrenByParent.get(parentId) ?? []
      list.push(department)
      childrenByParent.set(parentId, list)
    } else {
      roots.push(department)
    }
  }
  for (const list of childrenByParent.values()) list.sort(byOrder)
  roots.sort(byOrder)

  // Defensive: surface any records caught in a malformed cycle so nothing is hidden.
  const reachable = new Set<string>()
  const visit = (department: Department) => {
    if (reachable.has(department.id)) return
    reachable.add(department.id)
    for (const child of childrenByParent.get(department.id) ?? []) visit(child)
  }
  roots.forEach(visit)
  if (reachable.size < departments.length) {
    roots.push(...departments.filter(department => !reachable.has(department.id)).sort(byOrder))
  }

  return { childrenByParent, roots }
}

function ConfirmDeleteDialog({
  department,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  department: Department
  busy: boolean
  error: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return <Dialog
    title="Delete department"
    description="This permanently removes the department record."
    onClose={() => { if (!busy) onCancel() }}
    size="sm"
  >
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Delete <span className="font-semibold text-foreground">{department.name}</span>
        {department.code ? ` (${department.code})` : ""}? This action cannot be undone.
      </p>
      <p className="text-sm text-muted-foreground">
        Departments with child departments, employee records or assigned access scopes cannot be deleted.
        Deactivate them instead to preserve history.
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete department"}
        </Button>
      </div>
    </div>
  </Dialog>
}

type RowActionsProps = {
  department: Department
  canManage: boolean
  statusPending: boolean
  onView: (department: Department) => void
  onEdit: (department: Department) => void
  onToggleStatus: (department: Department) => void
  onDelete: (department: Department) => void
}

function RowActions({ department, canManage, statusPending, onView, onEdit, onToggleStatus, onDelete }: RowActionsProps) {
  return <div className="flex shrink-0 items-center gap-0.5">
    <Button type="button" variant="ghost" size="icon-xs"
      className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      aria-label={`View details for ${department.name}`} title="View details"
      onClick={() => onView(department)}>
      <Info size={14} aria-hidden="true"/>
    </Button>
    {canManage && <>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={`Edit ${department.name}`} title="Edit department"
        onClick={() => onEdit(department)}>
        <Pencil size={14} aria-hidden="true"/>
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={department.isActive ? `Deactivate ${department.name}` : `Activate ${department.name}`}
        title={department.isActive ? "Deactivate department" : "Activate department"}
        disabled={statusPending}
        onClick={() => onToggleStatus(department)}>
        {department.isActive
          ? <PowerOff size={14} aria-hidden="true"/>
          : <Power size={14} aria-hidden="true"/>}
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        aria-label={`Delete ${department.name}`} title="Delete department"
        onClick={() => onDelete(department)}>
        <Trash2 size={14} aria-hidden="true"/>
      </Button>
    </>}
  </div>
}

type HierarchyRowProps = {
  department: Department
  childrenByParent: Map<string, Department[]>
  ancestors: Set<string>
  canManage: boolean
  collapsed: Record<string, boolean>
  pendingStatusId: string | null
  onToggleCollapse: (id: string) => void
  onView: (department: Department) => void
  onEdit: (department: Department) => void
  onToggleStatus: (department: Department) => void
  onDelete: (department: Department) => void
}

function HierarchyRow({
  department,
  childrenByParent,
  ancestors,
  canManage,
  collapsed,
  pendingStatusId,
  onToggleCollapse,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}: HierarchyRowProps) {
  const allChildren = childrenByParent.get(department.id) ?? []
  const children = allChildren.filter(child => !ancestors.has(child.id))
  const hasChildren = allChildren.length > 0
  const isOpen = !collapsed[department.id]
  const nextAncestors = new Set(ancestors)
  nextAncestors.add(department.id)
  const statusPending = pendingStatusId === department.id

  return <li>
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-2 py-2 transition hover:border-input hover:shadow-sm sm:flex-nowrap sm:px-3">
      {hasChildren
        ? <button type="button" onClick={() => onToggleCollapse(department.id)}
            aria-label={isOpen ? `Collapse ${department.name}` : `Expand ${department.name}`}
            aria-expanded={isOpen}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground">
            <ChevronRight size={15} aria-hidden="true" className={cn("transition-transform", isOpen && "rotate-90")}/>
          </button>
        : <span aria-hidden="true" className="w-1 shrink-0"/>}
      {department.code && <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
        {department.code}
      </Badge>}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button"
            onClick={() => onView(department)}
            className="truncate text-left text-sm font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
            {department.name}
          </button>
          {!department.isActive && <Badge variant="muted" className="text-[10px] px-1.5 py-0.5">Inactive</Badge>}
        </div>
        <p className="truncate text-[11px] text-muted-foreground">
          {department.departmentHeadName ? `Head: ${department.departmentHeadName}` : "No department head"}
          {" · "}
          {department.employeeCount} active {department.employeeCount === 1 ? "employee" : "employees"}
          {department.childDepartmentCount > 0
            ? ` · ${department.childDepartmentCount} ${department.childDepartmentCount === 1 ? "sub-department" : "sub-departments"}`
            : ""}
        </p>
      </div>
      <RowActions department={department} canManage={canManage} statusPending={statusPending}
        onView={onView} onEdit={onEdit} onToggleStatus={onToggleStatus} onDelete={onDelete}/>
    </div>
    {hasChildren && isOpen && <ul className="ml-[11px] mt-1.5 space-y-1.5 border-l border-border pl-2">
      {children.map(child => <HierarchyRow key={child.id} department={child}
        childrenByParent={childrenByParent} ancestors={nextAncestors}
        canManage={canManage} collapsed={collapsed} pendingStatusId={pendingStatusId}
        onToggleCollapse={onToggleCollapse} onView={onView} onEdit={onEdit}
        onToggleStatus={onToggleStatus} onDelete={onDelete}/>)}
    </ul>}
  </li>
}

export default function DepartmentsPage() {
  const canManage = usePermission("departments.manage")
  const departmentsQuery = useDepartments()
  const statusMutation = useDepartmentStatus()
  const deleteMutation = useDeleteDepartment()

  const [view, setView] = useState<ViewMode>("hierarchy")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [formDialog, setFormDialog] = useState<{ department?: Department } | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Department | null>(null)
  const [notice, setNotice] = useState("")
  const [actionError, setActionError] = useState("")
  const [detailsError, setDetailsError] = useState("")
  const [deleteError, setDeleteError] = useState("")

  const departments = useMemo(() => departmentsQuery.data ?? [], [departmentsQuery.data])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    const statusMatched = departments.filter(department =>
      statusFilter === "all" ||
      (statusFilter === "active" ? department.isActive : !department.isActive))
    if (!term) return statusMatched

    const matches = statusMatched.filter(department =>
      [department.code, department.name, department.description ?? "", department.departmentHeadName ?? ""]
        .some(value => value.toLowerCase().includes(term)))
    const byId = new Map(departments.map(department => [department.id, department]))
    const withAncestors = new Map<string, Department>()
    for (const match of matches) {
      let cursor: Department | undefined = match
      const seen = new Set<string>()
      while (cursor && !seen.has(cursor.id)) {
        seen.add(cursor.id)
        withAncestors.set(cursor.id, cursor)
        cursor = cursor.parentDepartmentId ? byId.get(cursor.parentDepartmentId) : undefined
      }
    }
    return [...withAncestors.values()]
  }, [departments, search, statusFilter])

  const tree = useMemo(() => buildTree(visible), [visible])

  const selected = detailsId ? departments.find(department => department.id === detailsId) ?? null : null
  const term = search.trim().toLowerCase()
  const hasFilters = Boolean(term) || statusFilter !== "all"
  const activeCount = departments.filter(department => department.isActive).length
  const inactiveCount = departments.length - activeCount

  function clearFeedback() {
    setNotice("")
    setActionError("")
    setDetailsError("")
  }

  function openCreate() {
    clearFeedback()
    setFormDialog({})
  }

  function openEdit(department: Department) {
    clearFeedback()
    setDetailsId(null)
    setFormDialog({ department })
  }

  function openDetails(department: Department) {
    clearFeedback()
    setDetailsId(department.id)
  }

  function toggleStatus(department: Department, inDialog = false) {
    setNotice("")
    setActionError("")
    setDetailsError("")
    statusMutation.mutate(
      { id: department.id, isActive: !department.isActive, rowVersion: department.rowVersion },
      {
        onSuccess: updated => {
          setNotice(`Department "${updated.name}" ${updated.isActive ? "activated" : "deactivated"}.`)
        },
        onError: error => {
          if (inDialog) setDetailsError(error.message)
          else setActionError(error.message)
        },
      },
    )
  }

  function requestDelete(department: Department) {
    clearFeedback()
    setDeleteError("")
    setDetailsId(null)
    setPendingDelete(department)
  }

  function confirmDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setDeleteError("")
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setPendingDelete(null)
        setNotice(`Department "${target.name}" deleted.`)
      },
      onError: error => setDeleteError(error.message),
    })
  }

  return <div className="space-y-6">
    <PageHeader
      title="Departments"
      description="Manage the organizational hierarchy, department codes, heads and status."
      actions={canManage && <Button type="button" onClick={openCreate}>
        <Plus size={16} aria-hidden="true"/> New department
      </Button>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {departmentsQuery.isPending ? <p role="status">Loading departments…</p> :
      departmentsQuery.isError ? <div className="space-y-3">
        <Alert variant="destructive">{departmentsQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => departmentsQuery.refetch()}
          disabled={departmentsQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {departments.length > 0 && <>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {departments.length} {departments.length === 1 ? "department" : "departments"}
            </span>
            <span className="rounded-full bg-success-subtle px-2.5 py-1 text-success-subtle-foreground">
              {activeCount} active
            </span>
            {inactiveCount > 0 && <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {inactiveCount} inactive
            </span>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput className="w-full max-w-xs" label="Search departments"
                placeholder="Search code, name or department head"
                value={search} onChange={setSearch} inputClassName="h-8"/>
              <Select aria-label="Filter by status" className="w-36"
                value={statusFilter}
                onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
                <option value="all">All statuses</option>
                <option value="active">Active only</option>
                <option value="inactive">Inactive only</option>
              </Select>
            </div>
            <div className="inline-flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Department view">
              <button type="button" aria-pressed={view === "hierarchy"}
                onClick={() => setView("hierarchy")}
                className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  view === "hierarchy" ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                <ListTree size={14} aria-hidden="true"/> Hierarchy
              </button>
              <button type="button" aria-pressed={view === "list"}
                onClick={() => setView("list")}
                className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  view === "list" ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground")}>
                <List size={14} aria-hidden="true"/> List
              </button>
            </div>
          </div>
        </>}

        {!departments.length && <EmptyState
          icon={<Building2 size={20} aria-hidden="true"/>}
          title="No departments yet."
          description="Create the first department to start building your organizational hierarchy."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New department
          </Button>}
        />}

        {departments.length > 0 && !visible.length && <EmptyState
          title="No matching results."
          description={hasFilters
            ? "Try adjusting your search terms or status filter."
            : "No departments match the current view."}
        />}

        {visible.length > 0 && view === "hierarchy" && <div className="space-y-1.5">
          {tree.roots.map(department => <ul key={department.id}>
            <HierarchyRow department={department}
              childrenByParent={tree.childrenByParent} ancestors={new Set()}
              canManage={canManage} collapsed={collapsed}
              pendingStatusId={statusMutation.isPending ? statusMutation.variables?.id ?? null : null}
              onToggleCollapse={id => setCollapsed(current => ({ ...current, [id]: !current[id] }))}
              onView={openDetails} onEdit={openEdit}
              onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/>
          </ul>)}
        </div>}

        {visible.length > 0 && view === "list" && <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {[...visible].sort(byOrder).map(department =>
            <li key={department.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {department.code && <Badge variant="outline" className="font-mono text-[11px]">
                    {department.code}
                  </Badge>}
                  <button type="button" onClick={() => openDetails(department)}
                    className="break-words text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
                    {department.name}
                  </button>
                  <Badge variant={department.isActive ? "success" : "muted"}>
                    {department.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  {department.parentDepartmentName
                    ? `Parent: ${department.parentDepartmentName}`
                    : "Top-level department"}
                  {" · "}
                  {department.departmentHeadName
                    ? `Head: ${department.departmentHeadName}`
                    : "No department head"}
                  {" · "}
                  {department.employeeCount} active {department.employeeCount === 1 ? "employee" : "employees"}
                </p>
              </div>
              <RowActions department={department} canManage={canManage}
                statusPending={statusMutation.isPending && statusMutation.variables?.id === department.id}
                onView={openDetails} onEdit={openEdit}
                onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/>
            </li>)}
        </ul>}
      </>}

    {formDialog && <DepartmentFormDialog
      key={formDialog.department?.id ?? "new"}
      department={formDialog.department}
      departments={departments}
      onClose={() => setFormDialog(null)}
      onSaved={message => { clearFeedback(); setNotice(message) }}
    />}

    {selected && <DepartmentDetailsDialog
      department={selected}
      canManage={canManage}
      statusPending={statusMutation.isPending && statusMutation.variables?.id === selected.id}
      actionError={detailsError}
      onClose={() => { setDetailsId(null); setDetailsError("") }}
      onEdit={() => openEdit(selected)}
      onToggleStatus={() => toggleStatus(selected, true)}
      onRequestDelete={() => requestDelete(selected)}
    />}

    {pendingDelete && <ConfirmDeleteDialog
      department={pendingDelete}
      busy={deleteMutation.isPending}
      error={deleteError}
      onCancel={() => { setPendingDelete(null); setDeleteError("") }}
      onConfirm={confirmDelete}
    />}
  </div>
}
