import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { useMemo, useState } from "react"
import { Pencil, Plus, Power, PowerOff, Tags, Trash2 } from "lucide-react"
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
import EmploymentTypeDetailsDialog from "@/features/organization/employment/components/EmploymentTypeDetailsDialog"
import EmploymentTypeFormDialog from "@/features/organization/employment/components/EmploymentTypeFormDialog"
import {
  useDeleteEmploymentType,
  useEmploymentTypes,
  useEmploymentTypeStatus,
} from "@/features/organization/employment/hooks/use-employment"
import type { EmploymentType } from "@/features/organization/employment/schemas/employment-schema"

type StatusFilter = "all" | "active" | "inactive"

function ConfirmDeleteDialog({
  employmentType,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  employmentType: EmploymentType
  busy: boolean
  error: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return <Dialog
    title="Delete employment type"
    description="This permanently removes the employment type record."
    onClose={() => { if (!busy) onCancel() }}
    size="sm"
  >
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Delete <span className="font-semibold text-foreground">{employmentType.name}</span>
        {employmentType.code ? ` (${employmentType.code})` : ""}? This action cannot be undone.
      </p>
      <p className="text-sm text-muted-foreground">
        Employment types referenced by employee records cannot be deleted.
        Deactivate them instead to preserve history.
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete employment type"}
        </Button>
      </DialogActions>
    </div>
  </Dialog>
}

type RowActionsProps = {
  employmentType: EmploymentType
  canManage: boolean
  statusPending: boolean
  onView: (employmentType: EmploymentType) => void
  onEdit: (employmentType: EmploymentType) => void
  onToggleStatus: (employmentType: EmploymentType) => void
  onDelete: (employmentType: EmploymentType) => void
}

function RowActions({ employmentType, canManage, statusPending, onView, onEdit, onToggleStatus, onDelete }: RowActionsProps) {
  return <DirectoryActions label={employmentType.name} onView={() => onView(employmentType)} actions={canManage ? [
    { label: "Edit type", ariaLabel: `Edit ${employmentType.name}`, icon: <Pencil/>, onClick: () => onEdit(employmentType) },
    { label: employmentType.isActive ? "Deactivate" : "Activate", ariaLabel: `${employmentType.isActive ? "Deactivate" : "Activate"} ${employmentType.name}`,
      icon: employmentType.isActive ? <PowerOff/> : <Power/>, disabled: statusPending, onClick: () => onToggleStatus(employmentType) },
    { label: "Delete type", ariaLabel: `Delete ${employmentType.name}`, icon: <Trash2/>, destructive: true, onClick: () => onDelete(employmentType) },
  ] : []}/>
}

export default function EmploymentTypesPanel() {
  const canManage = usePermission("employment.manage")
  const typesQuery = useEmploymentTypes()
  const statusMutation = useEmploymentTypeStatus()
  const deleteMutation = useDeleteEmploymentType()

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [formDialog, setFormDialog] = useState<{ employmentType?: EmploymentType } | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<EmploymentType | null>(null)
  const [notice, setNotice] = useState("")
  const [actionError, setActionError] = useState("")
  const [detailsError, setDetailsError] = useState("")
  const [deleteError, setDeleteError] = useState("")

  const types = useMemo(() => typesQuery.data ?? [], [typesQuery.data])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return types.filter(type => {
      if (statusFilter !== "all" && (statusFilter === "active" ? !type.isActive : type.isActive)) return false
      if (!term) return true
      return [type.code, type.name, type.description ?? ""]
        .some(value => value.toLowerCase().includes(term))
    })
  }, [types, search, statusFilter])

  const selected = detailsId ? types.find(type => type.id === detailsId) ?? null : null
  const hasFilters = Boolean(search.trim()) || statusFilter !== "all"
  const activeCount = types.filter(type => type.isActive).length
  const inactiveCount = types.length - activeCount

  function clearFeedback() {
    setNotice("")
    setActionError("")
    setDetailsError("")
  }

  function openCreate() {
    clearFeedback()
    setFormDialog({})
  }

  function openEdit(employmentType: EmploymentType) {
    clearFeedback()
    setDetailsId(null)
    setFormDialog({ employmentType })
  }

  function openDetails(employmentType: EmploymentType) {
    clearFeedback()
    setDetailsId(employmentType.id)
  }

  function toggleStatus(employmentType: EmploymentType, inDialog = false) {
    setNotice("")
    setActionError("")
    setDetailsError("")
    statusMutation.mutate(
      { id: employmentType.id, isActive: !employmentType.isActive, rowVersion: employmentType.rowVersion },
      {
        onSuccess: updated => {
          setNotice(`Employment type "${updated.name}" ${updated.isActive ? "activated" : "deactivated"}.`)
        },
        onError: error => {
          if (inDialog) setDetailsError(error.message)
          else setActionError(error.message)
        },
      },
    )
  }

  function requestDelete(employmentType: EmploymentType) {
    clearFeedback()
    setDeleteError("")
    setDetailsId(null)
    setPendingDelete(employmentType)
  }

  function confirmDelete() {
    if (!pendingDelete) return
    const target = pendingDelete
    setDeleteError("")
    deleteMutation.mutate(target.id, {
      onSuccess: () => {
        setPendingDelete(null)
        setNotice(`Employment type "${target.name}" deleted.`)
      },
      onError: error => setDeleteError(error.message),
    })
  }

  return <div className="space-y-6">
    <PageHeader
      title="Employment types"
      description="Manage the employment arrangements available to your people."
      actions={canManage && <Button type="button" onClick={openCreate}>
        <Plus size={16} aria-hidden="true"/> New employment type
      </Button>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {typesQuery.isPending ? <LoadingState className="p-0">Loading employment types…</LoadingState> :
      typesQuery.isError ? <div className="space-y-3">
        <Alert variant="destructive">{typesQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => typesQuery.refetch()}
          disabled={typesQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {!types.length && <EmptyState
          icon={<Tags size={20} aria-hidden="true"/>}
          title="No employment types yet."
          description="Create the first employment type to classify employee records."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New employment type
          </Button>}
        />}

        {types.length > 0 && <DirectorySurface title="Type directory"
          summary={hasFilters ? `${visible.length} of ${types.length} shown` : `${types.length} types · ${activeCount} active${inactiveCount ? ` · ${inactiveCount} inactive` : ""}`}
          toolbar={<>
            <SearchInput className="w-full sm:w-64" label="Search employment types"
              placeholder="Search types" value={search} onChange={setSearch}/>
            <Select aria-label="Filter employment types by status" className="w-full sm:w-36"
              value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option><option value="active">Active only</option><option value="inactive">Inactive only</option>
            </Select>
          </>}>
          {visible.length ? <DirectoryRows rows={visible} label="Employment types" columns={[
            { key: "name", label: "Type", primary: true, cell: item => <>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <button type="button" onClick={() => openDetails(item)}
                  className="rounded-sm text-left font-semibold hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{item.name}</button>
                {item.code && <span className="font-mono text-xs text-muted-foreground">{item.code}</span>}
              </div>
              {item.description && <p className="mt-1 line-clamp-2 text-muted-foreground">{item.description}</p>}
            </> },
            { key: "employees", label: "Employees", width: "8rem", cell: item => <>
              <p>{item.employeeCount} {item.employeeCount === 1 ? "record" : "records"}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{item.activeEmployeeCount} active</p>
            </> },
            { key: "state", label: "State", width: "6rem", cell: item => <DirectoryState active={item.isActive}/> },
            { key: "actions", label: "Actions", width: "5rem", actions: true, cell: item => <RowActions employmentType={item} canManage={canManage}
              statusPending={statusMutation.isPending && statusMutation.variables?.id === item.id}
              onView={openDetails} onEdit={openEdit} onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/> },
          ]}/> : <div className="p-5 sm:p-6"><EmptyState title="No matching results."
            description="Try adjusting your search terms or filters."
            action={<Button variant="outline" onClick={() => { setSearch(""); setStatusFilter("all"); }}>Clear filters</Button>}/></div>}
        </DirectorySurface>}
      </>}

    {formDialog && <EmploymentTypeFormDialog
      key={formDialog.employmentType?.id ?? "new"}
      employmentType={formDialog.employmentType}
      onClose={() => setFormDialog(null)}
      onSaved={message => { clearFeedback(); setNotice(message) }}
    />}

    {selected && <EmploymentTypeDetailsDialog
      employmentType={selected}
      canManage={canManage}
      statusPending={statusMutation.isPending && statusMutation.variables?.id === selected.id}
      actionError={detailsError}
      onClose={() => { setDetailsId(null); setDetailsError("") }}
      onEdit={() => openEdit(selected)}
      onToggleStatus={() => toggleStatus(selected, true)}
      onRequestDelete={() => requestDelete(selected)}
    />}

    {pendingDelete && <ConfirmDeleteDialog
      employmentType={pendingDelete}
      busy={deleteMutation.isPending}
      error={deleteError}
      onCancel={() => { setPendingDelete(null); setDeleteError("") }}
      onConfirm={confirmDelete}
    />}
  </div>
}
