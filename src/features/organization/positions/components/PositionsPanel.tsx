import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { useMemo, useState } from "react"
import { BriefcaseBusiness, Pencil, Plus, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { usePermission } from "@/features/auth/hooks/use-account"
import PositionDetailsDialog from "@/features/organization/positions/components/PositionDetailsDialog"
import PositionFormDialog from "@/features/organization/positions/components/PositionFormDialog"
import { useDeletePosition, usePositions, usePositionStatus } from "@/features/organization/positions/hooks/use-positions"
import type { Position } from "@/features/organization/positions/schemas/position-schema"

type StatusFilter = "all" | "active" | "inactive"

function ConfirmDeleteDialog({
  position,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  position: Position
  busy: boolean
  error: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return <Dialog
    title="Delete position"
    description="This permanently removes the position record."
    onClose={() => { if (!busy) onCancel() }}
    size="sm"
  >
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Delete <span className="font-semibold text-foreground">{position.title}</span>
        {position.code ? ` (${position.code})` : ""}? This action cannot be undone.
      </p>
      <p className="text-sm text-muted-foreground">
        Positions referenced by department assignments or employee records cannot be deleted.
        Deactivate them instead to preserve history.
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete position"}
        </Button>
      </DialogActions>
    </div>
  </Dialog>
}

type RowActionsProps = {
  position: Position
  canManage: boolean
  statusPending: boolean
  onView: (position: Position) => void
  onEdit: (position: Position) => void
  onToggleStatus: (position: Position) => void
  onDelete: (position: Position) => void
}

function RowActions({ position, canManage, statusPending, onView, onEdit, onToggleStatus, onDelete }: RowActionsProps) {
  const label = position.title
  return <DirectoryActions label={label} onView={() => onView(position)}
    actions={canManage ? [
      { label: "Edit position", ariaLabel: `Edit ${label}`, icon: <Pencil/>, onClick: () => onEdit(position) },
      { label: position.isActive ? "Deactivate" : "Activate",
        ariaLabel: `${position.isActive ? "Deactivate" : "Activate"} ${label}`,
        icon: position.isActive ? <PowerOff/> : <Power/>, disabled: statusPending,
        onClick: () => onToggleStatus(position) },
      { label: "Delete position", ariaLabel: `Delete ${label}`, icon: <Trash2/>, destructive: true,
        onClick: () => onDelete(position) },
    ] : []}/>
}

function distinctValues(values: Array<string | null | undefined>, selected: string): string[] {
  const unique = new Set(values.filter((value): value is string => Boolean(value)))
  if (selected !== "all") unique.add(selected)
  return [...unique].sort((a, b) => a.localeCompare(b))
}

export default function PositionsPanel() {
  const canManage = usePermission("positions.manage")
  const positionsQuery = usePositions()
  const statusMutation = usePositionStatus()
  const deleteMutation = useDeletePosition()

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [levelFilter, setLevelFilter] = useState("all")
  const [classificationFilter, setClassificationFilter] = useState("all")
  const [formDialog, setFormDialog] = useState<{ position?: Position } | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Position | null>(null)
  const [notice, setNotice] = useState("")
  const [actionError, setActionError] = useState("")
  const [detailsError, setDetailsError] = useState("")
  const [deleteError, setDeleteError] = useState("")

  const positions = useMemo(() => positionsQuery.data ?? [], [positionsQuery.data])
  const levelOptions = useMemo(
    () => distinctValues(positions.map(position => position.jobLevel), levelFilter),
    [positions, levelFilter],
  )
  const classificationOptions = useMemo(
    () => distinctValues(positions.map(position => position.jobClassification), classificationFilter),
    [positions, classificationFilter],
  )

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return positions.filter(position => {
      if (statusFilter !== "all" && (statusFilter === "active" ? !position.isActive : position.isActive)) return false
      if (levelFilter !== "all" && (position.jobLevel ?? "") !== levelFilter) return false
      if (classificationFilter !== "all" && (position.jobClassification ?? "") !== classificationFilter) return false
      if (!term) return true
      return [position.code, position.title, position.description ?? "", position.jobLevel ?? "", position.jobClassification ?? ""]
        .some(value => value.toLowerCase().includes(term))
    })
  }, [positions, search, statusFilter, levelFilter, classificationFilter])

  const selected = detailsId ? positions.find(position => position.id === detailsId) ?? null : null
  const hasFilters = Boolean(search.trim()) || statusFilter !== "all" || levelFilter !== "all" || classificationFilter !== "all"
  const activeCount = positions.filter(position => position.isActive).length
  const inactiveCount = positions.length - activeCount

  function clearFeedback() {
    setNotice("")
    setActionError("")
    setDetailsError("")
  }

  function openCreate() {
    clearFeedback()
    setFormDialog({})
  }

  function openEdit(position: Position) {
    clearFeedback()
    setDetailsId(null)
    setFormDialog({ position })
  }

  function openDetails(position: Position) {
    clearFeedback()
    setDetailsId(position.id)
  }

  function toggleStatus(position: Position, inDialog = false) {
    setNotice("")
    setActionError("")
    setDetailsError("")
    statusMutation.mutate(
      { id: position.id, isActive: !position.isActive, rowVersion: position.rowVersion },
      {
        onSuccess: updated => {
          setNotice(`Position "${updated.title}" ${updated.isActive ? "activated" : "deactivated"}.`)
        },
        onError: error => {
          if (inDialog) setDetailsError(error.message)
          else setActionError(error.message)
        },
      },
    )
  }

  function requestDelete(position: Position) {
    clearFeedback()
    setDeleteError("")
    setDetailsId(null)
    setPendingDelete(position)
  }

  function confirmDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setDeleteError("")
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setPendingDelete(null)
        setNotice(`Position "${target.title}" deleted.`)
      },
      onError: error => setDeleteError(error.message),
    })
  }

  return <>
    <PageHeader
      title="Positions"
      description="Define job positions independently from employees, with unique codes, levels and classifications."
      actions={canManage && <Button type="button" onClick={openCreate}>
        <Plus size={16} aria-hidden="true"/> New position
      </Button>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {positionsQuery.isPending ? <LoadingState className="p-0">Loading positions…</LoadingState> :
      positionsQuery.isError ? <div className="space-y-3">
        <Alert variant="destructive">{positionsQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => positionsQuery.refetch()}
          disabled={positionsQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {!positions.length ? <EmptyState
          icon={<BriefcaseBusiness size={20} aria-hidden="true"/>}
          title="No positions yet."
          description="Create the first position to define the roles used across departments."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New position
          </Button>}
        /> : <DirectorySurface title="Position directory"
          summary={hasFilters ? `${visible.length} of ${positions.length} shown` :
            `${positions.length} ${positions.length === 1 ? "position" : "positions"} · ${activeCount} active${inactiveCount ? ` · ${inactiveCount} inactive` : ""}`}
          toolbar={<>
            <SearchInput className="w-full min-w-0 sm:w-64" label="Search positions"
              placeholder="Search positions" value={search} onChange={setSearch}/>
            <Select aria-label="Filter positions by status" className="w-full sm:w-36"
              value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </Select>
            <SearchableSelect aria-label="Filter by job level" className="w-full sm:w-40"
              value={levelFilter} onValueChange={level => setLevelFilter(level || "all")}
              options={[{ value: "all", label: "All job levels" }, ...levelOptions.map(level => ({ value: level, label: level }))]} />
            <SearchableSelect aria-label="Filter by job classification" className="w-full sm:w-48"
              value={classificationFilter} onValueChange={classification => setClassificationFilter(classification || "all")}
              options={[{ value: "all", label: "All classifications" }, ...classificationOptions.map(value => ({ value, label: value }))]} />
          </>}>
          {!visible.length ? <div className="p-5 sm:p-6"><EmptyState
            title="No matching results."
            description="Try adjusting your search terms or filters."
            action={<Button type="button" variant="outline" onClick={() => {
              setSearch(""); setStatusFilter("all"); setLevelFilter("all"); setClassificationFilter("all")
            }}>Clear filters</Button>}
          /></div> : <DirectoryRows rows={visible} label="Positions" columns={[
            { key: "position", label: "Position", primary: true, cell: position => <>
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <button type="button" onClick={() => openDetails(position)}
                  className="min-w-0 break-words rounded-sm text-left text-sm font-semibold text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {position.title}
                </button>
                {position.code && <span className="break-all font-mono text-xs text-muted-foreground">{position.code}</span>}
              </div>
              {position.description && <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{position.description}</p>}
            </> },
            { key: "level", label: "Job level", width: "7rem", cell: position => position.jobLevel || "Not set" },
            { key: "classification", label: "Classification", width: "8rem", cell: position => position.jobClassification || "Not set" },
            { key: "assignments", label: "Active assignments", width: "6rem", cell: position => position.activeAssignmentCount },
            { key: "employees", label: "Active employees", width: "6rem", cell: position => position.activeEmployeeCount },
            { key: "state", label: "State", width: "6rem", cell: position => <DirectoryState active={position.isActive}/> },
            { key: "actions", label: "Actions", width: "5rem", actions: true, cell: position =>
              <RowActions position={position} canManage={canManage}
                statusPending={statusMutation.isPending && statusMutation.variables?.id === position.id}
                onView={openDetails} onEdit={openEdit}
                onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/> },
          ]}/>}
        </DirectorySurface>}
      </>}

    {formDialog && <PositionFormDialog
      key={formDialog.position?.id ?? "new"}
      position={formDialog.position}
      onClose={() => setFormDialog(null)}
      onSaved={message => { clearFeedback(); setNotice(message) }}
    />}

    {selected && <PositionDetailsDialog
      position={selected}
      canManage={canManage}
      statusPending={statusMutation.isPending && statusMutation.variables?.id === selected.id}
      actionError={detailsError}
      onClose={() => { setDetailsId(null); setDetailsError("") }}
      onEdit={() => openEdit(selected)}
      onToggleStatus={() => toggleStatus(selected, true)}
      onRequestDelete={() => requestDelete(selected)}
    />}

    {pendingDelete && <ConfirmDeleteDialog
      position={pendingDelete}
      busy={deleteMutation.isPending}
      error={deleteError}
      onCancel={() => { setPendingDelete(null); setDeleteError("") }}
      onConfirm={confirmDelete}
    />}
  </>
}
