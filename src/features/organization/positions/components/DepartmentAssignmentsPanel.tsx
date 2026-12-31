import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useMemo, useState } from "react"
import { Building2, Pencil, Plus, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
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
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete assignment"}
        </Button>
      </DialogActions>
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
  return <DirectoryActions label={label} onView={() => onView(assignment)}
    actions={canManage ? [
      { label: "Edit assignment", ariaLabel: `Edit ${label}`, icon: <Pencil/>, onClick: () => onEdit(assignment) },
      { label: assignment.isActive ? "Deactivate" : "Activate",
        ariaLabel: `${assignment.isActive ? "Deactivate" : "Activate"} ${label}`,
        icon: assignment.isActive ? <PowerOff/> : <Power/>, disabled: statusPending,
        onClick: () => onToggleStatus(assignment) },
      { label: "Delete assignment", ariaLabel: `Delete ${label}`, icon: <Trash2/>, destructive: true,
        onClick: () => onDelete(assignment) },
    ] : []}/>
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

    {loading ? <LoadingState className="p-0">Loading department assignments…</LoadingState> :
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
        {!assignments.length ? <EmptyState
          icon={<Building2 size={20} aria-hidden="true"/>}
          title="No department assignments yet."
          description="Assign a position to a department to make it available for employee assignments."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New assignment
          </Button>}
        /> : <DirectorySurface title="Assignment directory"
          summary={hasFilters ? `${visible.length} of ${assignments.length} shown` :
            `${assignments.length} ${assignments.length === 1 ? "assignment" : "assignments"} · ${activeCount} active${inactiveCount ? ` · ${inactiveCount} inactive` : ""}`}
          toolbar={<>
            <SearchInput className="w-full min-w-0 sm:w-64" label="Search department assignments"
              placeholder="Search assignments" value={search} onChange={setSearch}/>
            <Select aria-label="Filter assignments by status" className="w-full sm:w-36"
              value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </Select>
            <SearchableSelect aria-label="Filter assignments by department" className="w-full sm:w-56"
              value={departmentFilter} onValueChange={nextValue => setDepartmentFilter(nextValue || "all")}
              options={[
                { value: "all", label: "All departments" },
                ...departmentOptions.map(([id, label]) => ({ value: id, label: label })),
              ]} />
          </>}>
          {!visible.length ? <div className="p-5 sm:p-6"><EmptyState
            title="No matching results."
            description="Try adjusting your search terms or filters."
            action={<Button type="button" variant="outline" onClick={() => {
              setSearch(""); setStatusFilter("all"); setDepartmentFilter("all")
            }}>Clear filters</Button>}
          /></div> : <DirectoryRows rows={visible} label="Department assignments" columns={[
            { key: "position", label: "Position", primary: true, cell: assignment =>
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <button type="button" onClick={() => openDetails(assignment)}
                  className="min-w-0 break-words rounded-sm text-left text-sm font-semibold text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {assignment.positionTitle}
                </button>
                {assignment.positionCode && <span className="break-all font-mono text-xs text-muted-foreground">{assignment.positionCode}</span>}
              </div> },
            { key: "department", label: "Department", width: "minmax(0,1fr)", cell: assignment => <>
              <span>{assignment.departmentName}</span>
              {assignment.departmentCode && <span className="mt-1 block break-all font-mono text-xs text-muted-foreground">{assignment.departmentCode}</span>}
            </> },
            { key: "headcount", label: "Authorized headcount", width: "7rem", cell: assignment => assignment.authorizedHeadcount ?? "Not set" },
            { key: "employees", label: "Active employees", width: "7rem", cell: assignment => assignment.activeEmployeeCount },
            { key: "state", label: "State", width: "6rem", cell: assignment => <DirectoryState active={assignment.isActive}/> },
            { key: "actions", label: "Actions", width: "5rem", actions: true, cell: assignment =>
              <RowActions assignment={assignment} canManage={canManage}
                statusPending={statusMutation.isPending && statusMutation.variables?.id === assignment.id}
                onView={openDetails} onEdit={openEdit}
                onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/> },
          ]}/>}
        </DirectorySurface>}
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
