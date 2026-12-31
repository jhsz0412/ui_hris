import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { useMemo, useState } from "react"
import { Pencil, Plus, Power, PowerOff, ShieldCheck, Trash2 } from "lucide-react"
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
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete employment status"}
        </Button>
      </DialogActions>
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

function RowActions({ employmentStatus, canManage, statusPending, onView, onEdit, onToggleStatus, onDelete }: RowActionsProps) {
  return <DirectoryActions label={employmentStatus.name} onView={() => onView(employmentStatus)} actions={canManage ? [
    { label: "Edit status", ariaLabel: `Edit ${employmentStatus.name}`, icon: <Pencil/>, onClick: () => onEdit(employmentStatus) },
    { label: employmentStatus.isActive ? "Deactivate" : "Activate", ariaLabel: `${employmentStatus.isActive ? "Deactivate" : "Activate"} ${employmentStatus.name}`,
      icon: employmentStatus.isActive ? <PowerOff/> : <Power/>, disabled: statusPending, onClick: () => onToggleStatus(employmentStatus) },
    { label: "Delete status", ariaLabel: `Delete ${employmentStatus.name}`, icon: <Trash2/>, destructive: true, onClick: () => onDelete(employmentStatus) },
  ] : []}/>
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
      description="Manage the stages of employment and the access each stage provides."
      actions={canManage && <Button type="button" onClick={openCreate}>
        <Plus size={16} aria-hidden="true"/> New employment status
      </Button>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {statusesQuery.isPending ? <LoadingState className="p-0">Loading employment statuses…</LoadingState> :
      statusesQuery.isError ? <div className="space-y-3">
        <Alert variant="destructive">{statusesQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => statusesQuery.refetch()}
          disabled={statusesQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {!statuses.length && <EmptyState
          icon={<ShieldCheck size={20} aria-hidden="true"/>}
          title="No employment statuses yet."
          description="Create the first employment status to classify employee access and transitions."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New employment status
          </Button>}
        />}

        {statuses.length > 0 && <DirectorySurface title="Status directory"
          summary={hasFilters ? `${visible.length} of ${statuses.length} shown` : `${statuses.length} statuses · ${activeCount} active${inactiveCount ? ` · ${inactiveCount} inactive` : ""}`}
          toolbar={<>
            <SearchInput className="w-full sm:w-64" label="Search employment statuses"
              placeholder="Search statuses" value={search} onChange={setSearch}/>
            <Select aria-label="Filter employment statuses by status" className="w-full sm:w-36"
              value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option><option value="active">Active only</option><option value="inactive">Inactive only</option>
            </Select>
            <Select aria-label="Filter employment statuses by access" className="w-full sm:w-40"
              value={accessFilter} onChange={event => setAccessFilter(event.target.value as AccessFilter)}>
              <option value="all">All access rules</option><option value="access">Allows access</option><option value="no-access">No access</option>
            </Select>
          </>}>
          {visible.length ? <DirectoryRows rows={visible} label="Employment statuses" columns={[
            { key: "name", label: "Status", primary: true, cell: item => <>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <button type="button" onClick={() => openDetails(item)}
                  className="rounded-sm text-left font-semibold hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{item.name}</button>
                {item.code && <span className="font-mono text-xs text-muted-foreground">{item.code}</span>}
              </div>
              {item.description && <p className="mt-1 line-clamp-2 text-muted-foreground">{item.description}</p>}
            </> },
            { key: "employees", label: "Employees", width: "8rem", cell: item => <span>{item.employeeCount} {item.employeeCount === 1 ? "record" : "records"}</span> },
            { key: "access", label: "System access", width: "8rem", cell: item => item.allowsAccess ? "Access allowed" : "No access" },
            { key: "state", label: "State", width: "6rem", cell: item => <DirectoryState active={item.isActive}/> },
            { key: "actions", label: "Actions", width: "5rem", actions: true, cell: item => <RowActions employmentStatus={item} canManage={canManage}
              statusPending={statusMutation.isPending && statusMutation.variables?.id === item.id}
              onView={openDetails} onEdit={openEdit} onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/> },
          ]}/> : <div className="p-5 sm:p-6"><EmptyState title="No matching results."
            description="Try adjusting your search terms or filters."
            action={<Button variant="outline" onClick={() => { setSearch(""); setStatusFilter("all"); setAccessFilter("all"); }}>Clear filters</Button>}/></div>}
        </DirectorySurface>}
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
