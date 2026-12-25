import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { usePermission } from "@/features/auth/hooks/use-account"
import { getPermissions } from "@/features/identity/permissions/api/permission-api"
import { createRole, setRolePermissions, updateRole } from "@/features/identity/roles/api/role-api"
import { useRoles } from "@/features/identity/roles/hooks/use-roles"
import {
  createRoleSchema,
  editRoleSchema,
  type CreateRoleInput,
  type EditRoleInput,
  type Role,
} from "@/features/identity/roles/schemas/role-schema"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField, Label } from "@/components/ui/form-field"
import Dialog from "@/components/ui/dialog"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"

function CreateRoleForm({ onCreated }: { onCreated: () => void }) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(createRoleSchema),
    defaultValues: { name: "", description: "" },
  })
  const create = useMutation({
    mutationFn: (values: CreateRoleInput) => createRole(values),
    onSuccess: () => { reset(); onCreated() },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create role</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit(values => create.mutate(values))}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Role name" htmlFor="role-name" error={errors.name?.message}>
              <Input id="role-name" {...register("name")}/>
            </FormField>
            <FormField label="Description" htmlFor="role-desc" error={errors.description?.message}>
              <Input id="role-desc" {...register("description")}/>
            </FormField>
          </div>
          {create.error && <Alert variant="destructive">{create.error.message}</Alert>}
          <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create role"}</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function RoleDetailPanel({ role, onChanged, onClose }: { role: Role; onChanged: () => void; onClose: () => void }) {
  const canReadPermissions = usePermission("identity.permissions.read")
  const permissions = useQuery({
    queryKey: ["identity", "permissions"],
    queryFn: ({ signal }) => getPermissions(signal),
    enabled: canReadPermissions,
    retry: false,
  })
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(() => role.permissionIds)
  const [notice, setNotice] = useState("")

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(editRoleSchema),
    values: { name: role.name, description: role.description ?? "", isActive: role.isActive },
  })

  const saveRole = useMutation({
    mutationFn: (values: EditRoleInput) => updateRole(role.id, {
      name: values.name,
      description: values.description || null,
      isActive: values.isActive,
      rowVersion: role.rowVersion,
    }),
    onSuccess: () => { setNotice("Role updated."); onChanged() },
  })

  const savePermissions = useMutation({
    mutationFn: () => setRolePermissions(role.id, selectedPermissions, role.rowVersion),
    onSuccess: () => { setNotice("Permissions updated."); onChanged() },
  })

  function togglePermission(id: string) {
    setSelectedPermissions(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id])
  }

  const error = saveRole.error?.message || savePermissions.error?.message

  return (
    <Dialog title={role.name} description={role.isSystemRole ? "Protected system role (read-only)" : ""} onClose={onClose} size="lg">
      <div className="space-y-6">
        {notice && <Alert variant="success" role="status">{notice}</Alert>}
        {error && <Alert variant="destructive">{error}</Alert>}

        {!role.isSystemRole && <>
          <form className="space-y-3 border-t border-border pt-4" onSubmit={handleSubmit(values => saveRole.mutate(values))}>
            <h3 className="font-semibold text-foreground">Role details</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Name" htmlFor="edit-role-name" error={errors.name?.message}>
                <Input id="edit-role-name" {...register("name")}/>
              </FormField>
              <FormField label="Description" htmlFor="edit-role-desc" error={errors.description?.message}>
                <Input id="edit-role-desc" {...register("description")}/>
              </FormField>
            </div>
            <Label htmlFor="edit-role-active" className="flex items-center gap-2 font-normal">
              <Checkbox id="edit-role-active" {...register("isActive")}/> Active
            </Label>
            <Button type="submit" disabled={saveRole.isPending}>Save role</Button>
          </form>

          {permissions.data && <div className="space-y-3 border-t border-border pt-4">
            <h3 className="font-semibold text-foreground">Permissions</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {permissions.data.map(p => (
                <Label key={p.id} className="mb-0 flex items-start gap-2 rounded-lg border border-border bg-card p-2.5 font-normal">
                  <Checkbox className="mt-0.5" checked={selectedPermissions.includes(p.id)} onChange={() => togglePermission(p.id)}/>
                  <span className="min-w-0">
                    <span className="block break-words font-medium text-foreground">{p.code}</span>
                    <span className="text-xs text-muted-foreground">{p.module}{p.name ? ` · ${p.name}` : ""}</span>
                  </span>
                </Label>
              ))}
            </div>
            <Button type="button" disabled={savePermissions.isPending} onClick={() => savePermissions.mutate()}>
              {savePermissions.isPending ? "Saving…" : "Save permissions"}
            </Button>
          </div>}
        </>}
      </div>
    </Dialog>
  )
}

export default function RolesPage() {
  const canCreate = usePermission("identity.roles.manage")
  const canGrant = usePermission("identity.grants.manage")
  const canEdit = canCreate && canGrant
  const queryClient = useQueryClient()
  const { query } = useRoles()
  const [search, setSearch] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const term = search.trim().toLowerCase()
  const rows = query.data?.filter(role =>
    [role.name, role.description ?? ""].some(v => v.toLowerCase().includes(term))
  ) ?? []
  const selectedRole = query.data?.find(r => r.id === selectedId) ?? null
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["identity", "roles"] })

  return <div className="space-y-6">
    <PageHeader
      title="Roles"
      actions={canCreate && (
        <Button variant={showCreate ? "outline" : "default"} onClick={() => setShowCreate(v => !v)}>
          {showCreate ? "Hide create form" : "New role"}
        </Button>
      )}
    />

    {canCreate && showCreate && <CreateRoleForm onCreated={() => { setShowCreate(false); refresh() }}/>}

    {canEdit && selectedRole && <RoleDetailPanel key={selectedRole.id + selectedRole.rowVersion}
      role={selectedRole} onChanged={refresh} onClose={() => setSelectedId(null)}/>}

    {query.isPending ? <p role="status">Loading roles…</p> :
      query.isError ? <div className="space-y-3">
        <Alert variant="destructive">{query.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>Retry</Button>
      </div> :
      <>
        <SearchInput label="Search roles" placeholder="Search roles" value={search} onChange={setSearch}/>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {rows.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0">
              <p className="font-medium text-foreground">{item.name}</p>
              {item.description && <p className="text-sm text-muted-foreground">{item.description}</p>}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-muted-foreground">
                {item.permissionIds.length} {item.permissionIds.length === 1 ? "permission" : "permissions"}
              </span>
              {canEdit && !item.isSystemRole && (
                <Button variant="outline" size="sm" onClick={() => setSelectedId(item.id)}>Manage</Button>
              )}
            </div>
          </li>)}
        </ul>
        {!rows.length && <EmptyState
          title={term ? "No matching results." : "No records yet."}
          description={term ? "Try adjusting your search terms." : "Create a role to get started."}
          action={canCreate && <Button onClick={() => setShowCreate(true)}>Create role</Button>}
        />}
      </>}
  </div>
}
