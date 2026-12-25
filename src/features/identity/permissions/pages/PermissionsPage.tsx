import { useState } from "react"
import { KeyRound, Layers, Pencil, Plus, Power, PowerOff, SearchX, Trash2 } from "lucide-react"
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

export default function PermissionsPage() {
  const canManage = usePermission("identity.permissions.manage")
  const { query } = usePermissions()
  const [search, setSearch] = useState("")
  const [moduleFilter, setModuleFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [notice, setNotice] = useState("")
  const [formState, setFormState] = useState<FormState>(null)
  const [deleteTarget, setDeleteTarget] = useState<Permission | null>(null)

  const permissions = query.data ?? []
  const total = permissions.length
  const active = permissions.filter(permission => permission.isActive).length
  const inactive = total - active
  const modules = Array.from(new Set(permissions
    .map(permission => permission.module.trim())
    .filter(Boolean)))
    .sort((a, b) => a.localeCompare(b))
  const activeModule = moduleFilter === "all" || modules.includes(moduleFilter) ? moduleFilter : "all"

  const term = search.trim().toLowerCase()
  const rows = permissions
    .filter(permission => {
      if (statusFilter === "active" && !permission.isActive) return false
      if (statusFilter === "inactive" && permission.isActive) return false
      if (activeModule !== "all" && permission.module.trim() !== activeModule) return false
      if (!term) return true
      return [permission.code, permission.name, permission.module, permission.description ?? ""]
        .some(value => value.toLowerCase().includes(term))
    })
    .sort((a, b) => a.module.localeCompare(b.module) || a.code.localeCompare(b.code))

  const hasFilters = term !== "" || activeModule !== "all" || statusFilter !== "all"
  const filteredCountLabel = `Showing ${rows.length} of ${total} ${total === 1 ? "permission" : "permissions"}`

  function clearFilters() {
    setSearch("")
    setModuleFilter("all")
    setStatusFilter("all")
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

    {query.isPending ? <p role="status">Loading permissions…</p> :
      query.isError ? <div className="space-y-3">
        <Alert variant="destructive">{query.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching}>
          Retry
        </Button>
      </div> :
      <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total permissions" value={total} icon={<KeyRound size={18}/>}/>
          <StatCard label="Active permissions" value={active} icon={<Power size={18}/>}/>
          <StatCard label="Inactive permissions" value={inactive} icon={<PowerOff size={18}/>}/>
          <StatCard label="Modules" value={modules.length} icon={<Layers size={18}/>}/>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_14rem_12rem_auto] lg:items-end">
              <div className="space-y-1">
                <Label htmlFor="permission-search">Search permissions</Label>
                <SearchInput
                  id="permission-search"
                  label="Search permissions"
                  placeholder="Search code, name, module, or description"
                  value={search}
                  onChange={setSearch}
                  inputClassName="h-8"
                />
              </div>
              <FormField label="Module" htmlFor="permission-module-filter">
                <Select
                  id="permission-module-filter"
                  value={activeModule}
                  onChange={event => setModuleFilter(event.target.value)}
                >
                  <option value="all">All modules</option>
                  {modules.map(module => <option key={module} value={module}>{module}</option>)}
                </Select>
              </FormField>
              <FormField label="Status" htmlFor="permission-status-filter">
                <Select
                  id="permission-status-filter"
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
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Permission directory</h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">{filteredCountLabel}</p>
          </div>
        </div>

        {rows.length > 0 ? <ul className="space-y-3" aria-label="Permissions">
          {rows.map(permission => {
            const deleteDisabled = permission.isSystem || permission.isActive
            const deleteTitle = permission.isSystem
              ? "System permissions cannot be deleted."
              : permission.isActive
                ? "Deactivate this permission before deleting it."
                : undefined
            return <li key={permission.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="break-all font-mono text-sm font-semibold text-foreground">{permission.code}</code>
                    {permission.module && <Badge variant="outline">{permission.module}</Badge>}
                    {permission.isSystem && <Badge variant="info">System</Badge>}
                    <Badge variant={permission.isActive ? "success" : "destructive"}>
                      {permission.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  {permission.name && <p className="font-medium text-foreground">{permission.name}</p>}
                  {permission.description && <p className="max-w-3xl text-sm text-muted-foreground">{permission.description}</p>}
                </div>

                {canManage && <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Edit permission ${permission.code}`}
                    onClick={() => setFormState({ mode: "edit", permission })}
                  >
                    <Pencil size={14} aria-hidden="true"/> Edit
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    aria-label={`Delete permission ${permission.code}`}
                    title={deleteTitle}
                    disabled={deleteDisabled}
                    onClick={() => setDeleteTarget(permission)}
                  >
                    <Trash2 size={14} aria-hidden="true"/> Delete
                  </Button>
                </div>}
              </div>
            </li>
          })}
        </ul> : <EmptyState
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
        />}
      </>}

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
