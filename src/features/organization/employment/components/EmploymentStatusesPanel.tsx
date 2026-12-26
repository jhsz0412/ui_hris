import { useMemo, useState } from "react"
import { Info, Pencil, Plus, Power, PowerOff, ShieldCheck, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import EmploymentStatusDetailsDialog from "@/features/organization/employment/components/EmploymentStatusDetailsDialog"
import EmploymentStatusFormDialog from "@/features/organization/employment/components/EmploymentStatusFormDialog"
import {
  useDeleteEmploymentStatus,
  useEmploymentStatuses,
  useEmploymentStatusState,
} from "@/features/organization/employment/hooks/use-employment"
import type { EmploymentStatus } from "@/features/organization/employment/schemas/employment-schema"

type StatusFilter = "all" | "active" | "inactive"
type AccessFilter = "all" | "access" | "no-access"

function ConfirmDeleteDialog({
  employmentStatus,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  employmentStatus: EmploymentStatus
  busy: boolean
  error: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return <Dialog
    title="Delete employment status"
    description="This permanently removes the employment status and its transition rules."
    onClose={() => { if (!busy) onCancel() }}
    size="sm"
  >
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Delete <span className="font-semibold text-foreground">{employmentStatus.name}</span>
        {employmentStatus.code ? ` (${employmentStatus.code})` : ""}? This action cannot be undone.
      </p>
      <p className="text-sm text-muted-foreground">
        Employment statuses referenced by employee records cannot be deleted.
        Deactivate them instead to preserve history.
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete employment status"}
        </Button>
      </div>
    </div>
  </Dialog>
}

type RowActionsProps = {
  employmentStatus: EmploymentStatus
  canManage: boolean
  statusPending: boolean
  onView: (employmentStatus: EmploymentStatus) => void
  onEdit: (employmentStatus: EmploymentStatus) => void
  onToggleStatus: (employmentStatus: EmploymentStatus) => void
  onDelete: (employmentStatus: EmploymentStatus) => void
}

function RowActions({
  employmentStatus,
  canManage,
  statusPending,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}: RowActionsProps) {
  return <div className="flex shrink-0 items-center gap-0.5">
    <Button type="button" variant="ghost" size="icon-xs"
      className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      aria-label={`View details for ${employmentStatus.name}`} title="View details"
      onClick={() => onView(employmentStatus)}>
      <Info size={14} aria-hidden="true"/>
    </Button>
    {canManage && <>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={`Edit ${employmentStatus.name}`} title="Edit employment status"
        onClick={() => onEdit(employmentStatus)}>
        <Pencil size={14} aria-hidden="true"/>
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={employmentStatus.isActive ? `Deactivate ${employmentStatus.name}` : `Activate ${employmentStatus.name}`}
        title={employmentStatus.isActive ? "Deactivate employment status" : "Activate employment status"}
        disabled={statusPending}
        onClick={() => onToggleStatus(employmentStatus)}>
        {employmentStatus.isActive
          ? <PowerOff size={14} aria-hidden="true"/>
          : <Power size={14} aria-hidden="true"/>}
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        aria-label={`Delete ${employmentStatus.name}`} title="Delete employment status"
        onClick={() => onDelete(employmentStatus)}>
        <Trash2 size={14} aria-hidden="true"/>
      </Button>
    </>}
  </div>
}

export default function EmploymentStatusesPanel() {
  const canManage = usePermission("employment.manage")
  const statusesQuery = useEmploymentStatuses()
  const statusMutation = useEmploymentStatusState()
  const deleteMutation = useDeleteEmploymentStatus()

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [accessFilter, setAccessFilter] = useState<AccessFilter>("all")
  const [formDialog, setFormDialog] = useState<{ employmentStatus?: EmploymentStatus } | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<EmploymentStatus | null>(null)
  const [notice, setNotice] = useState("")
  const [actionError, setActionError] = useState("")
  const [detailsError, setDetailsError] = useState("")
  const [deleteError, setDeleteError] = useState("")

  const statuses = useMemo(() => statusesQuery.data ?? [], [statusesQuery.data])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return statuses.filter(status => {
      if (statusFilter !== "all" && (statusFilter === "active" ? !status.isActive : status.isActive)) return false
      if (accessFilter === "access" && !status.allowsAccess) return false
      if (accessFilter === "no-access" && status.allowsAccess) return false
      if (!term) return true
      return [status.code, status.name, status.description ?? ""]
        .some(value => value.toLowerCase().includes(term))
    })
  }, [statuses, search, statusFilter, accessFilter])

  const selected = detailsId ? statuses.find(status => status.id === detailsId) ?? null : null
  const hasFilters = Boolean(search.trim()) || statusFilter !== "all" || accessFilter !== "all"
  const activeCount = statuses.filter(status => status.isActive).length
  const inactiveCount = statuses.length - activeCount

  function clearFeedback() {
    setNotice("")
    setActionError("")
    setDetailsError("")
  }

  function openCreate() {
    clearFeedback()
    setFormDialog({})
  }

  function openEdit(employmentStatus: EmploymentStatus) {
    clearFeedback()
    setDetailsId(null)
    setFormDialog({ employmentStatus })
  }

  function openDetails(employmentStatus: EmploymentStatus) {
    clearFeedback()
    setDetailsId(employmentStatus.id)
  }

  function toggleStatus(employmentStatus: EmploymentStatus, inDialog = false) {
    setNotice("")
    setActionError("")
    setDetailsError("")
    statusMutation.mutate(
      { id: employmentStatus.id, isActive: !employmentStatus.isActive, rowVersion: employmentStatus.rowVersion },
      {
        onSuccess: updated => {
          setNotice(`Employment status "${updated.name}" ${updated.isActive ? "activated" : "deactivated"}.`)
        },
        onError: error => {
          if (inDialog) setDetailsError(error.message)
          else setActionError(error.message)
        },
      },
    )
  }

  function requestDelete(employmentStatus: EmploymentStatus) {
    clearFeedback()
    setDeleteError("")
    setDetailsId(null)
    setPendingDelete(employmentStatus)
  }

  function confirmDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setDeleteError("")
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setPendingDelete(null)
        setNotice(`Employment status "${target.name}" deleted.`)
      },
      onError: error => setDeleteError(error.message),
    })
  }

  return <div className="space-y-6">
    <PageHeader
      title="Employment statuses"
      description="Define employment statuses, access rules and the transitions allowed between statuses."
      actions={canManage && <Button type="button" onClick={openCreate}>
        <Plus size={16} aria-hidden="true"/> New employment status
      </Button>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {statusesQuery.isPending ? <p role="status">Loading employment statuses…</p> :
      statusesQuery.isError ? <div className="space-y-3">
        <Alert variant="destructive">{statusesQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => statusesQuery.refetch()}
          disabled={statusesQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {statuses.length > 0 && <>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {statuses.length} {statuses.length === 1 ? "employment status" : "employment statuses"}
            </span>
            <span className="rounded-full bg-success-subtle px-2.5 py-1 text-success-subtle-foreground">
              {activeCount} active
            </span>
            {inactiveCount > 0 && <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {inactiveCount} inactive
            </span>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SearchInput className="w-full max-w-xs" label="Search employment statuses"
              placeholder="Search code, name or description"
              value={search} onChange={setSearch} inputClassName="h-8"/>
            <Select aria-label="Filter employment statuses by status" className="w-36"
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </Select>
            <Select aria-label="Filter employment statuses by access" className="w-40"
              value={accessFilter}
              onChange={event => setAccessFilter(event.target.value as AccessFilter)}>
              <option value="all">All access rules</option>
              <option value="access">Allows access</option>
              <option value="no-access">No access</option>
            </Select>
          </div>
        </>}

        {!statuses.length && <EmptyState
          icon={<ShieldCheck size={20} aria-hidden="true"/>}
          title="No employment statuses yet."
          description="Create the first employment status to classify employee access and transitions."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New employment status
          </Button>}
        />}

        {statuses.length > 0 && !visible.length && <EmptyState
          title="No matching results."
          description={hasFilters
            ? "Try adjusting your search terms or filters."
            : "No employment statuses match the current view."}
        />}

        {visible.length > 0 && <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {visible.map(status =>
            <li key={status.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {status.code && <Badge variant="outline" className="font-mono text-[11px]">
                    {status.code}
                  </Badge>}
                  <button type="button" onClick={() => openDetails(status)}
                    className="break-words text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
                    {status.name}
                  </button>
                  <Badge variant={status.isActive ? "success" : "muted"}>
                    {status.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <Badge variant={status.allowsAccess ? "info" : "muted"}>
                    {status.allowsAccess ? "Allows access" : "No access"}
                  </Badge>
                  <Badge variant="outline">Order {status.sortOrder}</Badge>
                </div>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  {status.employeeCount} {status.employeeCount === 1 ? "employee record" : "employee records"}
                  {" · "}
                  {status.allowedTransitionIds.length} allowed {status.allowedTransitionIds.length === 1 ? "transition" : "transitions"}
                  {status.description ? ` · ${status.description}` : ""}
                </p>
              </div>
              <RowActions employmentStatus={status} canManage={canManage}
                statusPending={statusMutation.isPending && statusMutation.variables?.id === status.id}
                onView={openDetails} onEdit={openEdit}
                onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/>
            </li>)}
        </ul>}
      </>}

    {formDialog && <EmploymentStatusFormDialog
      key={formDialog.employmentStatus?.id ?? "new"}
      employmentStatus={formDialog.employmentStatus}
      statuses={statuses}
      onClose={() => setFormDialog(null)}
      onSaved={message => { clearFeedback(); setNotice(message) }}
    />}

    {selected && <EmploymentStatusDetailsDialog
      employmentStatus={selected}
      statuses={statuses}
      canManage={canManage}
      statusPending={statusMutation.isPending && statusMutation.variables?.id === selected.id}
      actionError={detailsError}
      onClose={() => { setDetailsId(null); setDetailsError("") }}
      onEdit={() => openEdit(selected)}
      onToggleStatus={() => toggleStatus(selected, true)}
      onRequestDelete={() => requestDelete(selected)}
    />}

    {pendingDelete && <ConfirmDeleteDialog
      employmentStatus={pendingDelete}
      busy={deleteMutation.isPending}
      error={deleteError}
      onCancel={() => { setPendingDelete(null); setDeleteError("") }}
      onConfirm={confirmDelete}
    />}
  </div>
}
