import { useMemo, useState } from "react"
import { BriefcaseBusiness, Info, Pencil, Plus, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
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
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete position"}
        </Button>
      </div>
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
  return <div className="flex shrink-0 items-center gap-0.5">
    <Button type="button" variant="ghost" size="icon-xs"
      className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      aria-label={`View details for ${position.title}`} title="View details"
      onClick={() => onView(position)}>
      <Info size={14} aria-hidden="true"/>
    </Button>
    {canManage && <>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={`Edit ${position.title}`} title="Edit position"
        onClick={() => onEdit(position)}>
        <Pencil size={14} aria-hidden="true"/>
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={position.isActive ? `Deactivate ${position.title}` : `Activate ${position.title}`}
        title={position.isActive ? "Deactivate position" : "Activate position"}
        disabled={statusPending}
        onClick={() => onToggleStatus(position)}>
        {position.isActive
          ? <PowerOff size={14} aria-hidden="true"/>
          : <Power size={14} aria-hidden="true"/>}
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        aria-label={`Delete ${position.title}`} title="Delete position"
        onClick={() => onDelete(position)}>
        <Trash2 size={14} aria-hidden="true"/>
      </Button>
    </>}
  </div>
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

    {positionsQuery.isPending ? <p role="status">Loading positions…</p> :
      positionsQuery.isError ? <div className="space-y-3">
        <Alert variant="destructive">{positionsQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => positionsQuery.refetch()}
          disabled={positionsQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {positions.length > 0 && <>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {positions.length} {positions.length === 1 ? "position" : "positions"}
            </span>
            <span className="rounded-full bg-success-subtle px-2.5 py-1 text-success-subtle-foreground">
              {activeCount} active
            </span>
            {inactiveCount > 0 && <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {inactiveCount} inactive
            </span>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SearchInput className="w-full max-w-xs" label="Search positions"
              placeholder="Search code, title, level or classification"
              value={search} onChange={setSearch} inputClassName="h-8"/>
            <Select aria-label="Filter positions by status" className="w-36"
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </Select>
            <Select aria-label="Filter by job level" className="w-40"
              value={levelFilter} onChange={event => setLevelFilter(event.target.value)}>
              <option value="all">All job levels</option>
              {levelOptions.map(level => <option key={level} value={level}>{level}</option>)}
            </Select>
            <Select aria-label="Filter by job classification" className="w-48"
              value={classificationFilter} onChange={event => setClassificationFilter(event.target.value)}>
              <option value="all">All classifications</option>
              {classificationOptions.map(classification =>
                <option key={classification} value={classification}>{classification}</option>)}
            </Select>
          </div>
        </>}

        {!positions.length && <EmptyState
          icon={<BriefcaseBusiness size={20} aria-hidden="true"/>}
          title="No positions yet."
          description="Create the first position to define the roles used across departments."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New position
          </Button>}
        />}

        {positions.length > 0 && !visible.length && <EmptyState
          title="No matching results."
          description={hasFilters
            ? "Try adjusting your search terms or filters."
            : "No positions match the current view."}
        />}

        {visible.length > 0 && <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {visible.map(position =>
            <li key={position.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {position.code && <Badge variant="outline" className="font-mono text-[11px]">
                    {position.code}
                  </Badge>}
                  <button type="button" onClick={() => openDetails(position)}
                    className="break-words text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
                    {position.title}
                  </button>
                  <Badge variant={position.isActive ? "success" : "muted"}>
                    {position.isActive ? "Active" : "Inactive"}
                  </Badge>
                  {position.jobLevel && <Badge variant="info">{position.jobLevel}</Badge>}
                  {position.jobClassification && <Badge variant="outline">{position.jobClassification}</Badge>}
                </div>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  {position.activeAssignmentCount} active {position.activeAssignmentCount === 1 ? "department assignment" : "department assignments"}
                  {" · "}
                  {position.activeEmployeeCount} active {position.activeEmployeeCount === 1 ? "employee" : "employees"}
                </p>
              </div>
              <RowActions position={position} canManage={canManage}
                statusPending={statusMutation.isPending && statusMutation.variables?.id === position.id}
                onView={openDetails} onEdit={openEdit}
                onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/>
            </li>)}
        </ul>}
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
