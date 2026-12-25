import { useId, useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Info, Lock, SearchX } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { SearchInput } from "@/components/ui/search-input"
import { usePermission } from "@/features/auth/hooks/use-account"
import { getPermissions } from "@/features/identity/permissions/api/permission-api"
import { permissionsQueryKey } from "@/features/identity/permissions/hooks/use-permissions"
import {
  useCreateRole,
  useSetRolePermissions,
  useUpdateRole,
} from "@/features/identity/roles/hooks/use-roles"
import {
  roleFormSchema,
  type Role,
  type RoleFormInput,
} from "@/features/identity/roles/schemas/role-schema"

type RoleFormValues = RoleFormInput

function FormGroup({ title, description, children }: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return <section className="space-y-3 rounded-lg border border-border bg-card p-4">
    <div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
    </div>
    {children}
  </section>
}

export default function RoleFormDialog({ role, defaultDescription, onClose, onSaved }: {
  role?: Role
  defaultDescription?: string
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const descriptionId = useId()
  const isEditing = !!role
  const canReadPermissions = usePermission("identity.permissions.read")
  const canGrant = usePermission("identity.grants.manage")
  const permissionsEnabled = canReadPermissions && canGrant
  const create = useCreateRole()
  const update = useUpdateRole()
  const setPermissions = useSetRolePermissions()
  const saving = create.isPending || update.isPending || setPermissions.isPending

  const permissions = useQuery({
    queryKey: permissionsQueryKey,
    queryFn: ({ signal }) => getPermissions(signal),
    enabled: permissionsEnabled,
    retry: false,
  })

  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(() => role?.permissionIds ?? [])
  const [permissionSearch, setPermissionSearch] = useState("")

  const { register, handleSubmit, formState: { errors } } = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: {
      name: role?.name ?? "",
      description: role?.description ?? defaultDescription ?? "",
      isActive: role?.isActive ?? true,
    },
  })

  const activePermissions = permissions.data?.filter(permission => permission.isActive) ?? []
  const permissionTerm = permissionSearch.trim().toLowerCase()
  const visiblePermissions = activePermissions.filter(permission =>
    [permission.code, permission.name, permission.module, permission.description ?? ""]
      .some(value => value.toLowerCase().includes(permissionTerm)))
  const error = create.error?.message || update.error?.message || setPermissions.error?.message

  function togglePermission(id: string) {
    setSelectedPermissions(current => current.includes(id)
      ? current.filter(value => value !== id)
      : [...current, id])
  }

  async function submit(values: RoleFormValues) {
    const name = values.name.trim()
    const description = values.description?.trim() || undefined
    const activeIds = new Set(activePermissions.map(permission => permission.id))
    const ids = permissionsEnabled
      ? selectedPermissions.filter(id => activeIds.has(id))
      : []
    try {
      if (role) {
        const updated = await update.mutateAsync({
          id: role.id,
          values: {
            name,
            description: description ?? "",
            isActive: values.isActive,
          },
          rowVersion: role.rowVersion,
        })
        if (permissionsEnabled && permissions.data) {
          await setPermissions.mutateAsync({ id: role.id, ids, rowVersion: updated.rowVersion })
        }
        onSaved("Role updated.")
        return
      }
      const created = await create.mutateAsync({ name, description })
      if (permissionsEnabled && ids.length > 0) {
        await setPermissions.mutateAsync({ id: created.id, ids, rowVersion: created.rowVersion })
      }
      onSaved("Role created.")
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  function handleSubmitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSubmit(submit)(event)
  }

  return <Dialog
    title={isEditing ? "Edit role" : "New role"}
    description={isEditing
      ? "Update the role details and assigned permissions."
      : "Create a role, then assign the permissions it grants."}
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmitEvent}>
      <Alert variant="info" role="status" className="flex items-start gap-2 p-3">
        <span className="mt-0.5 shrink-0"><Info size={15} aria-hidden="true"/></span>
        <span>Changes to role permissions take effect for assigned users on their next request.</span>
      </Alert>

      <FormGroup title="Role details" description="Role names are unique and can be up to 64 characters.">
        <FormField label="Role name" htmlFor="role-name" error={errors.name?.message}>
          <Input id="role-name" placeholder="e.g. HR Auditor" autoComplete="off" disabled={saving} {...register("name")}/>
        </FormField>
        <FormField label="Description" htmlFor={descriptionId} error={errors.description?.message}>
          <textarea
            id={descriptionId}
            rows={3}
            placeholder="Explain what this role is used for."
            disabled={saving}
            className="min-h-20 w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30"
            {...register("description")}
          />
        </FormField>
      </FormGroup>

      {isEditing && <FormGroup title="Availability" description="Inactive roles cannot be assigned to users. Existing grants stay visible until removed.">
        <div className="space-y-1">
          <Label htmlFor="role-active" className="mb-0 inline-flex items-center gap-2 font-normal">
            <Checkbox id="role-active" disabled={saving} {...register("isActive")}/> Active
          </Label>
          <p className="text-xs text-muted-foreground">Deactivate a role to stop new assignments.</p>
        </div>
      </FormGroup>}

      {permissionsEnabled && <FormGroup
        title="Permissions"
        description="Select the permissions this role grants. Only active permissions can be assigned."
      >
        {permissions.isError && <Alert variant="destructive">{permissions.error.message}</Alert>}
        {permissions.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading permissions…</p> : <>
          <SearchInput
            label="Search permissions"
            placeholder="Search code, name, or module"
            value={permissionSearch}
            onChange={setPermissionSearch}
            inputClassName="h-8"
          />
          {visiblePermissions.length > 0 ? <div className="grid max-h-64 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {visiblePermissions.map(permission => <Label
              key={permission.id}
              htmlFor={`role-permission-${permission.id}`}
              className="mb-0 flex items-start gap-2 rounded-lg border border-border bg-background p-2.5 font-normal"
            >
              <Checkbox
                id={`role-permission-${permission.id}`}
                className="mt-0.5"
                disabled={saving}
                checked={selectedPermissions.includes(permission.id)}
                onChange={() => togglePermission(permission.id)}
              />
              <span className="min-w-0">
                <span className="block break-words font-mono text-xs font-semibold text-foreground">{permission.code}</span>
                <span className="block break-words text-xs text-muted-foreground">
                  {permission.module}{permission.name ? ` · ${permission.name}` : ""}
                </span>
              </span>
            </Label>)}
          </div> : <EmptyState
            icon={<SearchX size={20} aria-hidden="true"/>}
            title="No matching permissions."
            description="Try a different search term."
          />}
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {selectedPermissions.length} selected
          </p>
        </>}
      </FormGroup>}

      {!permissionsEnabled && isEditing && <Alert variant="info" role="status" className="flex items-start gap-2 p-3">
        <span className="mt-0.5 shrink-0"><Lock size={15} aria-hidden="true"/></span>
        <span>You can update role details only. Permission assignment requires permission and grant management access.</span>
      </Alert>}

      {error && <Alert variant="destructive">{error}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving || (isEditing && permissionsEnabled && permissions.isPending)}>
          {saving ? (isEditing ? "Saving…" : "Creating…") : (isEditing ? "Save role" : "Create role")}
        </Button>
      </div>
    </form>
  </Dialog>
}
