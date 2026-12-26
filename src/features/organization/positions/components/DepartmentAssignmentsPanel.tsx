import { useMemo, useState } from "react"
import { Building2, Info, Pencil, Plus, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import DepartmentAssignmentDetailsDialog from "@/features/organization/positions/components/DepartmentAssignmentDetailsDialog"
import DepartmentAssignmentFormDialog from "@/features/organization/positions/components/DepartmentAssignmentFormDialog"
import {
  useDeleteDepartmentPosition,
  useDepartmentPositions,
  useDepartmentPositionStatus,
} from "@/features/organization/positions/hooks/use-department-positions"
import { usePositions } from "@/features/organization/positions/hooks/use-positions"
import type { DepartmentPosition } from "@/features/organization/positions/schemas/department-position-schema"

type StatusFilter = "all" | "active" | "inactive"

function assignmentLabel(assignment: DepartmentPosition): string {
  return `${assignment.positionTitle} in ${assignment.departmentName}`
}

function ConfirmDeleteDialog({
  assignment,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  assignment: DepartmentPosition
  busy: boolean
  error: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return <Dialog
    title="Delete department assignment"
    description="This permanently removes the department assignment record."
    onClose={() => { if (!busy) onCancel() }}
    size="sm"
  >
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Remove <span className="font-semibold text-foreground">{assignment.positionTitle}</span> from{" "}
        <span className="font-semibold text-foreground">{assignment.departmentName}</span>? This action cannot be undone.
      </p>
      <p className="text-sm text-muted-foreground">
        Assignments referenced by employee records cannot be deleted. Deactivate them instead to preserve history.
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete assignment"}
        </Button>
      </div>
    </div>
  </Dialog>
}

type RowActionsProps = {
  assignment: DepartmentPosition
  canManage: boolean
  statusPending: boolean
  onView: (assignment: DepartmentPosition) => void
  onEdit: (assignment: DepartmentPosition) => void
  onToggleStatus: (assignment: DepartmentPosition) => void
  onDelete: (assignment: DepartmentPosition) => void
}

function RowActions({ assignment, canManage, statusPending, onView, onEdit, onToggleStatus, onDelete }: RowActionsProps) {
  const label = assignmentLabel(assignment)
  return <div className="flex shrink-0 items-center gap-0.5">
    <Button type="button" variant="ghost" size="icon-xs"
      className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      aria-label={`View details for ${label}`} title="View details"
      onClick={() => onView(assignment)}>
      <Info size={14} aria-hidden="true"/>
    </Button>
    {canManage && <>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={`Edit ${label}`} title="Edit assignment"
        onClick={() => onEdit(assignment)}>
        <Pencil size={14} aria-hidden="true"/>
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={assignment.isActive ? `Deactivate ${label}` : `Activate ${label}`}
        title={assignment.isActive ? "Deactivate assignment" : "Activate assignment"}
        disabled={statusPending}
        onClick={() => onToggleStatus(assignment)}>
        {assignment.isActive
          ? <PowerOff size={14} aria-hidden="true"/>
          : <Power size={14} aria-hidden="true"/>}
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        aria-label={`Delete ${label}`} title="Delete assignment"
        onClick={() => onDelete(assignment)}>
        <Trash2 size={14} aria-hidden="true"/>
      </Button>
    </>}
  </div>
}

export default function DepartmentAssignmentsPanel() {
  const canManage = usePermission("positions.manage")
  const positionsQuery = usePositions()
  const assignmentsQuery = useDepartmentPositions(true)
  const statusMutation = useDepartmentPositionStatus()
  const deleteMutation = useDeleteDepartmentPosition()

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [departmentFilter, setDepartmentFilter] = useState("all")
  const [formDialog, setFormDialog] = useState<{ assignment?: DepartmentPosition } | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<DepartmentPosition | null>(null)
  const [notice, setNotice] = useState("")
  const [actionError, setActionError] = useState("")
  const [detailsError, setDetailsError] = useState("")
  const [deleteError, setDeleteError] = useState("")

  const positions = useMemo(() => positionsQuery.data ?? [], [positionsQuery.data])
  const assignments = useMemo(() => assignmentsQuery.data ?? [], [assignmentsQuery.data])

  const departmentOptions = useMemo(() => {
    const byId = new Map<string, string>()
    for (const assignment of assignments) {
      byId.set(assignment.departmentId,
        `${assignment.departmentCode ? `${assignment.departmentCode} · ` : ""}${assignment.departmentName}`)
    }
    if (departmentFilter !== "all" && !byId.has(departmentFilter)) byId.set(departmentFilter, "Selected department")
    return [...byId.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [assignments, departmentFilter])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return assignments.filter(assignment => {
      if (statusFilter !== "all" &&
        (statusFilter === "active" ? !assignment.isActive : assignment.isActive)) return false
      if (departmentFilter !== "all" && assignment.departmentId !== departmentFilter) return false
      if (!term) return true
      return [assignment.departmentCode, assignment.departmentName, assignment.positionCode, assignment.positionTitle]
        .some(value => value.toLowerCase().includes(term))
    })
  }, [assignments, search, statusFilter, departmentFilter])

  const selected = detailsId ? assignments.find(assignment => assignment.id === detailsId) ?? null : null
  const loading = assignmentsQuery.isPending || positionsQuery.isPending
  const hasError = assignmentsQuery.isError || positionsQuery.isError
  const loadError = assignmentsQuery.error?.message ?? positionsQuery.error?.message ?? ""
  const hasFilters = Boolean(search.trim()) || statusFilter !== "all" || departmentFilter !== "all"
  const activeCount = assignments.filter(assignment => assignment.isActive).length
  const inactiveCount = assignments.length - activeCount

  function clearFeedback() {
    setNotice("")
    setActionError("")
    setDetailsError("")
  }

  function openCreate() {
    clearFeedback()
    setFormDialog({})
  }

  function openEdit(assignment: DepartmentPosition) {
    clearFeedback()
    setDetailsId(null)
    setFormDialog({ assignment })
  }

  function openDetails(assignment: DepartmentPosition) {
    clearFeedback()
    setDetailsId(assignment.id)
  }

  function toggleStatus(assignment: DepartmentPosition, inDialog = false) {
    setNotice("")
    setActionError("")
    setDetailsError("")
    statusMutation.mutate(
      { id: assignment.id, isActive: !assignment.isActive, rowVersion: assignment.rowVersion },
      {
        onSuccess: updated => {
          setNotice(`Assignment "${updated.positionTitle}" in ${updated.departmentName} ${updated.isActive ? "activated" : "deactivated"}.`)
        },
        onError: error => {
          if (inDialog) setDetailsError(error.message)
          else setActionError(error.message)
        },
      },
    )
  }

  function requestDelete(assignment: DepartmentPosition) {
    clearFeedback()
    setDeleteError("")
    setDetailsId(null)
    setPendingDelete(assignment)
  }

  function confirmDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setDeleteError("")
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setPendingDelete(null)
        setNotice(`Assignment "${target.positionTitle}" in ${target.departmentName} deleted.`)
      },
      onError: error => setDeleteError(error.message),
    })
  }

  return <>
    <PageHeader
      title="Department assignments"
      description="Control which positions are available within each department and their optional authorized headcount."
      actions={canManage && <Button type="button" onClick={openCreate} disabled={loading || hasError}>
        <Plus size={16} aria-hidden="true"/> New assignment
      </Button>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {loading ? <p role="status">Loading department assignments…</p> :
      hasError ? <div className="space-y-3">
        <Alert variant="destructive">{loadError}</Alert>
        <Button type="button" variant="outline"
          onClick={() => {
            if (assignmentsQuery.isError) void assignmentsQuery.refetch()
            if (positionsQuery.isError) void positionsQuery.refetch()
          }}
          disabled={assignmentsQuery.isFetching || positionsQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {assignments.length > 0 && <>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {assignments.length} {assignments.length === 1 ? "assignment" : "assignments"}
            </span>
            <span className="rounded-full bg-success-subtle px-2.5 py-1 text-success-subtle-foreground">
              {activeCount} active
            </span>
            {inactiveCount > 0 && <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {inactiveCount} inactive
            </span>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SearchInput className="w-full max-w-xs" label="Search department assignments"
              placeholder="Search department, position code or title"
              value={search} onChange={setSearch} inputClassName="h-8"/>
            <Select aria-label="Filter assignments by status" className="w-36"
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </Select>
            <Select aria-label="Filter assignments by department" className="w-56"
              value={departmentFilter} onChange={event => setDepartmentFilter(event.target.value)}>
              <option value="all">All departments</option>
              {departmentOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </Select>
          </div>
        </>}

        {!assignments.length && <EmptyState
          icon={<Building2 size={20} aria-hidden="true"/>}
          title="No department assignments yet."
          description="Assign a position to a department to make it available for employee assignments."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New assignment
          </Button>}
        />}

        {assignments.length > 0 && !visible.length && <EmptyState
          title="No matching results."
          description={hasFilters
            ? "Try adjusting your search terms or filters."
            : "No department assignments match the current view."}
        />}

        {visible.length > 0 && <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {visible.map(assignment =>
            <li key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {assignment.departmentCode && <Badge variant="outline" className="font-mono text-[11px]">
                    {assignment.departmentCode}
                  </Badge>}
                  <button type="button" onClick={() => openDetails(assignment)}
                    className="break-words text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
                    {assignment.positionTitle}
                  </button>
                  <span className="text-sm text-muted-foreground">in {assignment.departmentName}</span>
                  <Badge variant={assignment.isActive ? "success" : "muted"}>
                    {assignment.isActive ? "Active" : "Inactive"}
                  </Badge>
                  {assignment.positionCode && <Badge variant="outline" className="font-mono text-[11px]">
                    {assignment.positionCode}
                  </Badge>}
                </div>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  Authorized headcount: {assignment.authorizedHeadcount == null ? "Not set" : assignment.authorizedHeadcount}
                  {" · "}
                  {assignment.activeEmployeeCount} active {assignment.activeEmployeeCount === 1 ? "employee" : "employees"}
                  {assignment.totalEmployeeCount !== assignment.activeEmployeeCount
                    ? ` (${assignment.totalEmployeeCount} total records)`
                    : ""}
                </p>
              </div>
              <RowActions assignment={assignment} canManage={canManage}
                statusPending={statusMutation.isPending && statusMutation.variables?.id === assignment.id}
                onView={openDetails} onEdit={openEdit}
                onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/>
            </li>)}
        </ul>}
      </>}

    {formDialog && <DepartmentAssignmentFormDialog
      key={formDialog.assignment?.id ?? "new"}
      assignment={formDialog.assignment}
      positions={positions}
      onClose={() => setFormDialog(null)}
      onSaved={message => { clearFeedback(); setNotice(message) }}
    />}

    {selected && <DepartmentAssignmentDetailsDialog
      assignment={selected}
      canManage={canManage}
      statusPending={statusMutation.isPending && statusMutation.variables?.id === selected.id}
      actionError={detailsError}
      onClose={() => { setDetailsId(null); setDetailsError("") }}
      onEdit={() => openEdit(selected)}
      onToggleStatus={() => toggleStatus(selected, true)}
      onRequestDelete={() => requestDelete(selected)}
    />}

    {pendingDelete && <ConfirmDeleteDialog
      assignment={pendingDelete}
      busy={deleteMutation.isPending}
      error={deleteError}
      onCancel={() => { setPendingDelete(null); setDeleteError("") }}
      onConfirm={confirmDelete}
    />}
  </>
}
