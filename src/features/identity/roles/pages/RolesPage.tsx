import { LoadingState } from "@/components/ui/loading-state"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useState } from "react"
import { Pencil, Plus, SearchX, ShieldCheck, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import DeleteRoleDialog from "@/features/identity/roles/components/DeleteRoleDialog"
import RoleFormDialog from "@/features/identity/roles/components/RoleFormDialog"
import { useRoles } from "@/features/identity/roles/hooks/use-roles"
import type { Role } from "@/features/identity/roles/schemas/role-schema"

type StatusFilter = "all" | "active" | "inactive"
type FormState = { mode: "create" } | { mode: "edit"; role: Role } | null

const statusOptions: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
]

export default function RolesPage() {
  const canCreate = usePermission("identity.roles.manage")
  const canGrant = usePermission("identity.grants.manage")
  const canEdit = canCreate && canGrant
  const { query } = useRoles()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [notice, setNotice] = useState("")
  const [formState, setFormState] = useState<FormState>(null)
  const [deleteTarget, setDeleteTarget] = useState<Role | null>(null)

  const roles = query.data ?? []
  const total = roles.length

  const term = search.trim().toLowerCase()
  const rows = roles
    .filter(role => {
      if (statusFilter === "active" && !role.isActive) return false
      if (statusFilter === "inactive" && role.isActive) return false
      if (!term) return true
      return [role.name, role.description ?? ""].some(value => value.toLowerCase().includes(term))
    })
    .sort((a, b) => Number(b.isSystemRole) - Number(a.isSystemRole) || a.name.localeCompare(b.name))

  const hasFilters = term !== "" || statusFilter !== "all"
  const filteredCountLabel = `Showing ${rows.length} of ${total} ${total === 1 ? "role" : "roles"}`

  function clearFilters() {
    setSearch("")
    setStatusFilter("all")
  }

  return <div className="space-y-6">
    <PageHeader
      title="Roles"
      description="Create roles and configure the permissions each role grants."
      actions={canCreate && (
        <Button onClick={() => setFormState({ mode: "create" })}>
          <Plus size={15} aria-hidden="true"/> New role
        </Button>
      )}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {!canCreate && <Alert variant="info" role="status">
      You have read-only access to roles. Contact an administrator to make changes.
    </Alert>}
    {canCreate && !canGrant && <Alert variant="info" role="status">
      You can create roles. Editing, deleting and assigning permissions require grant management access.
    </Alert>}

    {query.isPending ? <LoadingState className="p-0">Loading roles…</LoadingState> :
      query.isError ? <div className="space-y-3">
        <Alert variant="destructive">{query.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>
          Retry
        </Button>
      </div> :
      <DirectorySurface title="Role directory" summary={filteredCountLabel}
        toolbar={<>
          <SearchInput id="role-search" label="Search roles" placeholder="Search roles"
            value={search} onChange={setSearch} className="w-full sm:w-64"/>
          <Select id="role-status-filter" aria-label="Status" className="w-full sm:w-36"
            value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>
            {statusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
          {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>}
        </>}
      >
        {rows.length > 0 ? <DirectoryRows rows={rows} label="Roles" columns={[
          { key: "role", label: "Role", primary: true, cell: role => <>
            <p className="font-semibold">{role.name}</p>
            {role.description && <p className="mt-1 text-muted-foreground">{role.description}</p>}
          </> },
          { key: "permissions", label: "Permissions", width: "8rem", cell: role => role.permissionIds.length },
          { key: "type", label: "Type", width: "7rem", cell: role => role.isSystemRole ? "System" : "Custom" },
          { key: "state", label: "State", width: "6rem", cell: role => <DirectoryState active={role.isActive}/> },
          { key: "actions", label: "Actions", width: "4rem", actions: true, cell: role => canEdit &&
            <DirectoryActions label={role.name} actions={[
              { label: "Edit role", ariaLabel: `Edit role ${role.name}`, icon: <Pencil/>,
                disabled: role.isSystemRole, title: role.isSystemRole ? "System roles cannot be changed." : undefined,
                onClick: () => setFormState({ mode: "edit", role }) },
              { label: "Delete role", ariaLabel: `Delete role ${role.name}`, icon: <Trash2/>, destructive: true,
                disabled: role.isSystemRole, title: role.isSystemRole ? "System roles cannot be changed." : undefined,
                onClick: () => setDeleteTarget(role) },
            ]}/>
          },
        ]}/> : <div className="p-5 sm:p-6"><EmptyState
          icon={hasFilters ? <SearchX size={22} aria-hidden="true"/> : <ShieldCheck size={22} aria-hidden="true"/>}
          title={hasFilters ? "No matching results." : "No roles yet."}
          description={hasFilters
            ? "Try adjusting your search or filters."
            : "Create a role to start grouping permissions for users."}
          action={hasFilters
            ? <Button variant="outline" onClick={clearFilters}>Reset filters</Button>
            : canCreate
              ? <Button onClick={() => setFormState({ mode: "create" })}><Plus size={15} aria-hidden="true"/> Create role</Button>
              : undefined}
        /></div>}
      </DirectorySurface>}

    {formState && <RoleFormDialog
      key={formState.mode === "edit" ? `${formState.role.id}-${formState.role.rowVersion}` : "create"}
      role={formState.mode === "edit" ? formState.role : undefined}
      defaultDescription={term ? search.trim() : ""}
      onClose={() => setFormState(null)}
      onSaved={message => {
        setFormState(null)
        setNotice(message)
      }}
    />}

    {deleteTarget && <DeleteRoleDialog
      key={deleteTarget.id}
      role={deleteTarget}
      onClose={() => setDeleteTarget(null)}
      onDeleted={() => {
        setDeleteTarget(null)
        setNotice("Role deleted.")
      }}
    />}
  </div>
}
