import { useMemo, useState } from "react"
import { Info, Pencil, Plus, Power, PowerOff, Tags, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete employment type"}
        </Button>
      </div>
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
  return <div className="flex shrink-0 items-center gap-0.5">
    <Button type="button" variant="ghost" size="icon-xs"
      className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      aria-label={`View details for ${employmentType.name}`} title="View details"
      onClick={() => onView(employmentType)}>
      <Info size={14} aria-hidden="true"/>
    </Button>
    {canManage && <>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={`Edit ${employmentType.name}`} title="Edit employment type"
        onClick={() => onEdit(employmentType)}>
        <Pencil size={14} aria-hidden="true"/>
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={employmentType.isActive ? `Deactivate ${employmentType.name}` : `Activate ${employmentType.name}`}
        title={employmentType.isActive ? "Deactivate employment type" : "Activate employment type"}
        disabled={statusPending}
        onClick={() => onToggleStatus(employmentType)}>
        {employmentType.isActive
          ? <PowerOff size={14} aria-hidden="true"/>
          : <Power size={14} aria-hidden="true"/>}
      </Button>
      <Button type="button" variant="ghost" size="icon-xs"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        aria-label={`Delete ${employmentType.name}`} title="Delete employment type"
        onClick={() => onDelete(employmentType)}>
        <Trash2 size={14} aria-hidden="true"/>
      </Button>
    </>}
  </div>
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
      description="Define employment types with unique codes, display order and active status."
      actions={canManage && <Button type="button" onClick={openCreate}>
        <Plus size={16} aria-hidden="true"/> New employment type
      </Button>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {typesQuery.isPending ? <p role="status">Loading employment types…</p> :
      typesQuery.isError ? <div className="space-y-3">
        <Alert variant="destructive">{typesQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => typesQuery.refetch()}
          disabled={typesQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {types.length > 0 && <>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
            <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {types.length} {types.length === 1 ? "employment type" : "employment types"}
            </span>
            <span className="rounded-full bg-success-subtle px-2.5 py-1 text-success-subtle-foreground">
              {activeCount} active
            </span>
            {inactiveCount > 0 && <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
              {inactiveCount} inactive
            </span>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SearchInput className="w-full max-w-xs" label="Search employment types"
              placeholder="Search code, name or description"
              value={search} onChange={setSearch} inputClassName="h-8"/>
            <Select aria-label="Filter employment types by status" className="w-36"
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </Select>
          </div>
        </>}

        {!types.length && <EmptyState
          icon={<Tags size={20} aria-hidden="true"/>}
          title="No employment types yet."
          description="Create the first employment type to classify employee records."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New employment type
          </Button>}
        />}

        {types.length > 0 && !visible.length && <EmptyState
          title="No matching results."
          description={hasFilters
            ? "Try adjusting your search terms or filters."
            : "No employment types match the current view."}
        />}

        {visible.length > 0 && <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {visible.map(type =>
            <li key={type.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {type.code && <Badge variant="outline" className="font-mono text-[11px]">
                    {type.code}
                  </Badge>}
                  <button type="button" onClick={() => openDetails(type)}
                    className="break-words text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm">
                    {type.name}
                  </button>
                  <Badge variant={type.isActive ? "success" : "muted"}>
                    {type.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <Badge variant="outline">Order {type.sortOrder}</Badge>
                </div>
                <p className="mt-1 break-words text-sm text-muted-foreground">
                  {type.activeEmployeeCount} active {type.activeEmployeeCount === 1 ? "employee" : "employees"}
                  {" · "}
                  {type.employeeCount} {type.employeeCount === 1 ? "employee record" : "employee records"}
                  {type.description ? ` · ${type.description}` : ""}
                </p>
              </div>
              <RowActions employmentType={type} canManage={canManage}
                statusPending={statusMutation.isPending && statusMutation.variables?.id === type.id}
                onView={openDetails} onEdit={openEdit}
                onToggleStatus={target => toggleStatus(target)} onDelete={requestDelete}/>
            </li>)}
        </ul>}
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
