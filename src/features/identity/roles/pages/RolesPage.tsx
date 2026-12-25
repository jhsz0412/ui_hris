import { useState } from "react"
import { Layers, Pencil, Plus, Power, PowerOff, SearchX, ShieldCheck, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField, Label } from "@/components/ui/form-field"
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

function StatCard({ label, value, icon }: {
  label: string
  value: number
  icon: React.ReactNode
}) {
  return <Card>
    <CardContent className="flex items-center justify-between gap-4 p-5">
      <div>
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      </div>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground" aria-hidden="true">
        {icon}
      </span>
    </CardContent>
  </Card>
}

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
  const active = roles.filter(role => role.isActive).length
  const inactive = total - active
  const system = roles.filter(role => role.isSystemRole).length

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

    {query.isPending ? <p role="status">Loading roles…</p> :
      query.isError ? <div className="space-y-3">
        <Alert variant="destructive">{query.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>
          Retry
        </Button>
      </div> :
      <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total roles" value={total} icon={<ShieldCheck size={18}/>}/>
          <StatCard label="Active roles" value={active} icon={<Power size={18}/>}/>
          <StatCard label="Inactive roles" value={inactive} icon={<PowerOff size={18}/>}/>
          <StatCard label="System roles" value={system} icon={<Layers size={18}/>}/>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_12rem_auto] lg:items-end">
              <div className="space-y-1">
                <Label htmlFor="role-search">Search roles</Label>
                <SearchInput
                  id="role-search"
                  label="Search roles"
                  placeholder="Search role name or description"
                  value={search}
                  onChange={setSearch}
                  inputClassName="h-8"
                />
              </div>
              <FormField label="Status" htmlFor="role-status-filter">
                <Select
                  id="role-status-filter"
                  value={statusFilter}
                  onChange={event => setStatusFilter(event.target.value as StatusFilter)}
                >
                  {statusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </Select>
              </FormField>
              <Button
                type="button"
                variant="ghost"
                onClick={clearFilters}
                disabled={!hasFilters}
                className="justify-self-start lg:justify-self-end"
              >
                Clear filters
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Role directory</h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">{filteredCountLabel}</p>
          </div>
        </div>

        {rows.length > 0 ? <ul className="space-y-3" aria-label="Roles">
          {rows.map(role => {
            const protectedTitle = role.isSystemRole ? "System roles cannot be changed." : undefined
            return <li key={role.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="break-words font-semibold text-foreground">{role.name}</p>
                    {role.isSystemRole && <Badge variant="info">System</Badge>}
                    <Badge variant={role.isActive ? "success" : "destructive"}>
                      {role.isActive ? "Active" : "Inactive"}
                    </Badge>
                    <Badge variant="outline">
                      {role.permissionIds.length} {role.permissionIds.length === 1 ? "permission" : "permissions"}
                    </Badge>
                  </div>
                  {role.description && <p className="max-w-3xl text-sm text-muted-foreground">{role.description}</p>}
                </div>

                {canEdit && <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Edit role ${role.name}`}
                    title={protectedTitle}
                    disabled={role.isSystemRole}
                    onClick={() => setFormState({ mode: "edit", role })}
                  >
                    <Pencil size={14} aria-hidden="true"/> Edit
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    aria-label={`Delete role ${role.name}`}
                    title={protectedTitle}
                    disabled={role.isSystemRole}
                    onClick={() => setDeleteTarget(role)}
                  >
                    <Trash2 size={14} aria-hidden="true"/> Delete
                  </Button>
                </div>}
              </div>
            </li>
          })}
        </ul> : <EmptyState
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
        />}
      </>}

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
