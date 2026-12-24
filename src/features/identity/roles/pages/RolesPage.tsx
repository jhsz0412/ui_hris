import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Search } from "lucide-react"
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

function CreateRoleForm({ onCreated }: { onCreated: () => void }) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(createRoleSchema),
    defaultValues: { name: "", description: "" },
  })
  const create = useMutation({
    mutationFn: (values: CreateRoleInput) => createRole(values),
    onSuccess: () => { reset(); onCreated() },
  })
  const error = errors.name?.message || errors.description?.message || create.error?.message

  return <form className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5"
    onSubmit={handleSubmit(values => create.mutate(values))}>
    <h2 className="text-lg font-semibold">Create role</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor="role-name" className="text-sm font-medium">Role name</label>
        <Input id="role-name" {...register("name")}/>
      </div>
      <div>
        <label htmlFor="role-desc" className="text-sm font-medium">Description</label>
        <Input id="role-desc" {...register("description")}/>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create role"}</Button>
  </form>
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

  const error = errors.name?.message || saveRole.error?.message || savePermissions.error?.message

  return <section className="space-y-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-xl font-semibold">{role.name}</h2>
        {role.isSystemRole && <p className="text-sm text-slate-600">Protected system role (read-only)</p>}
      </div>
      <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
    </div>
    {notice && <p role="status" className="text-sm font-medium text-teal-700">{notice}</p>}
    {error && <p role="alert">{error}</p>}

    {!role.isSystemRole && <>
      <form className="space-y-3 border-t pt-4" onSubmit={handleSubmit(values => saveRole.mutate(values))}>
        <h3 className="font-semibold">Role details</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-role-name" className="text-sm">Name</label>
            <Input id="edit-role-name" {...register("name")}/>
          </div>
          <div>
            <label htmlFor="edit-role-desc" className="text-sm">Description</label>
            <Input id="edit-role-desc" {...register("description")}/>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("isActive")}/> Active
        </label>
        <Button type="submit" disabled={saveRole.isPending}>Save role</Button>
      </form>

      {permissions.data && <div className="space-y-3 border-t pt-4">
        <h3 className="font-semibold">Permissions</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {permissions.data.map(p => (
            <label key={p.id} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-sm">
              <input type="checkbox" checked={selectedPermissions.includes(p.id)} onChange={() => togglePermission(p.id)}/>
              <span>
                <span className="block font-medium">{p.code}</span>
                <span className="text-xs text-slate-600">{p.module}{p.name ? ` · ${p.name}` : ""}</span>
              </span>
            </label>
          ))}
        </div>
        <Button type="button" disabled={savePermissions.isPending} onClick={() => savePermissions.mutate()}>
          {savePermissions.isPending ? "Saving…" : "Save permissions"}
        </Button>
      </div>}
    </>}
  </section>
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
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1>Roles</h1>
      {canCreate && <Button variant={showCreate ? "outline" : "default"} onClick={() => setShowCreate(v => !v)}>
        {showCreate ? "Hide create form" : "New role"}
      </Button>}
    </div>

    {canCreate && showCreate && <CreateRoleForm onCreated={() => { setShowCreate(false); refresh() }}/>}

    {canEdit && selectedRole && <RoleDetailPanel key={selectedRole.id + selectedRole.rowVersion}
      role={selectedRole} onChanged={refresh} onClose={() => setSelectedId(null)}/>}

    {query.isPending ? <p role="status">Loading roles…</p> :
      query.isError ? <div className="space-y-3">
        <p role="alert">{query.error.message}</p>
        <Button onClick={() => query.refetch()} disabled={query.isFetching}>Retry</Button>
      </div> :
      <>
        <div className="relative">
          <Search size={17} className="absolute left-3 top-3 text-slate-500" aria-hidden/>
          <Input className="h-10 pl-10" type="search" aria-label="Search roles" placeholder="Search roles"
            value={search} onChange={e => setSearch(e.target.value)}/>
        </div>
        <ul className="divide-y divide-slate-200">
          {rows.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-4">
            <div>
              <span className="font-medium">{item.name}</span>
              {item.description && <p className="text-sm text-slate-600">{item.description}</p>}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-slate-600">
                {item.permissionIds.length + (item.permissionIds.length === 1 ? " permission" : " permissions")}
              </span>
              {canEdit && !item.isSystemRole && (
                <Button variant="outline" size="sm" onClick={() => setSelectedId(item.id)}>Manage</Button>
              )}
            </div>
          </li>)}
        </ul>
        {!rows.length && <p role="status">{term ? "No matching results." : "No records yet."}</p>}
      </>}
  </div>
}
