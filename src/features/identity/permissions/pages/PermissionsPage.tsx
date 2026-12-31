import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useState } from "react"
import { KeyRound, Pencil, Plus, SearchX, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { identityPageSize } from "@/features/identity/directory"
import DeletePermissionDialog from "@/features/identity/permissions/components/DeletePermissionDialog"
import PermissionFormDialog from "@/features/identity/permissions/components/PermissionFormDialog"
import { usePermissions } from "@/features/identity/permissions/hooks/use-permissions"
import type { Permission } from "@/features/identity/permissions/schemas/permission-schema"

type StatusFilter = "all" | "active" | "inactive"
type FormState = { mode: "create" } | { mode: "edit"; permission: Permission } | null

const statusOptions: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
]

export default function PermissionsPage() {
  const canManage = usePermission("identity.permissions.manage")
  const { query } = usePermissions()
  const [search, setSearch] = useState("")
  const [moduleFilter, setModuleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState("")
  const [formState, setFormState] = useState<FormState>(null)
  const [deleteTarget, setDeleteTarget] = useState<Permission | null>(null)

  const permissions = query.data ?? []
  const total = permissions.length
  const modules = Array.from(new Set(permissions
    .map(permission => permission.module.trim())
    .filter(Boolean)))
    .sort((a, b) => a.localeCompare(b))
  const activeModule = moduleFilter === "all" || modules.includes(moduleFilter) ? moduleFilter : "all"

  const term = search.trim().toLowerCase()
  const matches = permissions
    .filter(permission => {
      if (statusFilter === "active" && !permission.isActive) return false
      if (statusFilter === "inactive" && permission.isActive) return false
      if (activeModule !== "all" && permission.module.trim() !== activeModule) return false
      if (!term) return true
      return [permission.code, permission.name, permission.module, permission.description ?? ""]
        .some(value => value.toLowerCase().includes(term))
    })
    .sort((a, b) => a.module.localeCompare(b.module) || a.code.localeCompare(b.code))

  const lastPage = Math.max(1, Math.ceil(matches.length / identityPageSize))
  const currentPage = Math.min(page, lastPage)
  if (page !== currentPage) setPage(currentPage)
  const rows = matches.slice((currentPage - 1) * identityPageSize, currentPage * identityPageSize)
  const hasFilters = term !== "" || activeModule !== "all" || statusFilter !== "all"
  const paginated = matches.length > identityPageSize
  const filteredCountLabel = paginated
    ? (hasFilters ? `${matches.length} of ${total} permissions match` : `${total} permissions`)
    : `Showing ${matches.length} of ${total} ${total === 1 ? "permission" : "permissions"}`

  function clearFilters() {
    setSearch("")
    setModuleFilter("all")
    setStatusFilter("all")
    setPage(1)
  }

  return <div className="space-y-6">
    <PageHeader
      title="Permissions"
      description="Manage permission codes and module metadata used for role and service-account access."
      actions={canManage && (
        <Button onClick={() => setFormState({ mode: "create" })}>
          <Plus size={15} aria-hidden="true"/> New permission
        </Button>
      )}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {!canManage && <Alert variant="info" role="status">
      You have read-only access to permissions. Contact an administrator to make changes.
    </Alert>}

    {query.isPending ? <LoadingState className="p-0">Loading permissions…</LoadingState> :
      query.isError ? <div className="space-y-3">
        <Alert variant="destructive">{query.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>
          Retry
        </Button>
      </div> :
      <DirectorySurface title="Permission directory" summary={filteredCountLabel}
        footer={paginated && <Pagination page={currentPage} pageSize={identityPageSize}
          total={matches.length} onChange={setPage} />}
        toolbar={<>
          <SearchInput id="permission-search" label="Search permissions" placeholder="Search permissions"
            value={search} onChange={value => { setSearch(value); setPage(1) }} className="w-full sm:w-64"/>
          <SearchableSelect id="permission-module-filter" aria-label="Module" className="w-full sm:w-36"
            value={activeModule} onValueChange={value => { setModuleFilter(value || "all"); setPage(1) }}
            options={[
              { value: "all", label: "All modules" },
              ...modules.map(module => ({ value: module, label: module })),
            ]} />
          <Select id="permission-status-filter" aria-label="Status" className="w-full sm:w-36"
            value={statusFilter} onChange={event => { setStatusFilter(event.target.value as StatusFilter); setPage(1) }}>
            {statusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
          {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>}
        </>}
      >
        {rows.length > 0 ? <DirectoryRows rows={rows} label="Permissions" columns={[
          { key: "permission", label: "Permission", primary: true, cell: permission => <>
            <p className="font-semibold">{permission.name || permission.code}</p>
            {permission.name && <code className="mt-0.5 block break-all font-mono text-xs text-muted-foreground">{permission.code}</code>}
            {permission.description && <p className="mt-1 text-muted-foreground">{permission.description}</p>}
          </> },
          { key: "module", label: "Module", width: "8rem", cell: permission => permission.module || "Unassigned" },
          { key: "type", label: "Type", width: "6rem", cell: permission => permission.isSystem ? "System" : "Custom" },
          { key: "state", label: "State", width: "6rem", cell: permission => <DirectoryState active={permission.isActive}/> },
          { key: "actions", label: "Actions", width: "4rem", actions: true, cell: permission => canManage &&
            <DirectoryActions label={permission.code} actions={[
              { label: "Edit permission", ariaLabel: `Edit permission ${permission.code}`, icon: <Pencil/>,
                onClick: () => setFormState({ mode: "edit", permission }) },
              { label: "Delete permission", ariaLabel: `Delete permission ${permission.code}`, icon: <Trash2/>, destructive: true,
                disabled: permission.isSystem || permission.isActive,
                title: permission.isSystem ? "System permissions cannot be deleted." : permission.isActive ? "Deactivate this permission before deleting it." : undefined,
                onClick: () => setDeleteTarget(permission) },
            ]}/>
          },
        ]}/> : <div className="p-5 sm:p-6"><EmptyState
          icon={hasFilters ? <SearchX size={22} aria-hidden="true"/> : <KeyRound size={22} aria-hidden="true"/>}
          title={hasFilters ? "No matching results." : "No permissions yet."}
          description={hasFilters
            ? "Try adjusting your search or filters."
            : "Create a permission to start organizing access across modules."}
          action={hasFilters
            ? <Button variant="outline" onClick={clearFilters}>Reset filters</Button>
            : canManage
              ? <Button onClick={() => setFormState({ mode: "create" })}><Plus size={15} aria-hidden="true"/> Create permission</Button>
              : undefined}
        /></div>}
      </DirectorySurface>}

    {formState && <PermissionFormDialog
      key={formState.mode === "edit" ? `${formState.permission.id}-${formState.permission.rowVersion}` : "create"}
      permission={formState.mode === "edit" ? formState.permission : undefined}
      modules={modules}
      defaultModule={activeModule === "all" ? "" : activeModule}
      onClose={() => setFormState(null)}
      onSaved={message => {
        setFormState(null)
        setNotice(message)
      }}
    />}

    {deleteTarget && <DeletePermissionDialog
      key={deleteTarget.id}
      permission={deleteTarget}
      onClose={() => setDeleteTarget(null)}
      onDeleted={() => {
        setDeleteTarget(null)
        setNotice("Permission deleted.")
      }}
    />}
  </div>
}
