import { useId, type FormEvent } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Info, Lock } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import {
  createPermissionSchema,
  editPermissionFormSchema,
  type CreatePermissionInput,
  type Permission,
} from "@/features/identity/permissions/schemas/permission-schema"
import { useCreatePermission, useUpdatePermission } from "@/features/identity/permissions/hooks/use-permissions"

type PermissionFormValues = CreatePermissionInput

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

export default function PermissionFormDialog({ permission, modules, defaultModule = "", onClose, onSaved }: {
  permission?: Permission
  modules: string[]
  defaultModule?: string
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const moduleListId = useId()
  const isEditing = !!permission
  const isSystem = permission?.isSystem ?? false
  const create = useCreatePermission()
  const update = useUpdatePermission()
  const saving = create.isPending || update.isPending

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<PermissionFormValues>({
    resolver: zodResolver(isEditing ? editPermissionFormSchema : createPermissionSchema),
    defaultValues: {
      code: permission?.code ?? "",
      name: permission?.name ?? "",
      module: permission?.module ?? defaultModule,
      description: permission?.description ?? "",
      isActive: isSystem ? true : permission?.isActive ?? true,
    },
  })

  const error = create.error?.message || update.error?.message

  function submit(values: PermissionFormValues) {
    const details = {
      name: values.name.trim(),
      module: values.module.trim(),
      description: values.description?.trim() || undefined,
      isActive: isSystem ? true : values.isActive,
    }
    if (permission) {
      update.mutate({
        id: permission.id,
        values: { ...details, rowVersion: permission.rowVersion },
      }, {
        onSuccess: () => onSaved("Permission updated."),
      })
      return
    }
    create.mutate({ code: values.code.trim().toLowerCase(), ...details }, {
      onSuccess: () => onSaved("Permission created."),
    })
  }

  function handleSubmitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSubmit(submit)(event)
  }

  return <Dialog
    title={isEditing ? "Edit permission" : "New permission"}
    description={isEditing ? "Update how this permission is described in the directory." : "Add a new permission code to the directory."}
    onClose={onClose}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmitEvent}>
      {isEditing && <Alert variant="info" role="status" className="flex items-start gap-2 p-3">
        <span className="mt-0.5 shrink-0"><Lock size={15} aria-hidden="true"/></span>
        <span>{isSystem
          ? "This is a system permission. You can edit its metadata, but it cannot be deactivated or deleted."
          : "Permission codes cannot be changed after creation. Update the metadata or availability below."}</span>
      </Alert>}

      {!isEditing && <Alert variant="info" role="status" className="flex items-start gap-2 p-3">
        <span className="mt-0.5 shrink-0"><Info size={15} aria-hidden="true"/></span>
        <span>New custom permissions are automatically granted to the System Administrator role.</span>
      </Alert>}

      <FormGroup title="Permission details" description="Codes identify the permission in APIs and menu configuration.">
        <FormField
          label="Permission code"
          htmlFor="permission-code"
          error={errors.code?.message}
          description={isEditing ? "Codes are immutable and normalized to lowercase." : "Lowercase letters, digits, dots, underscores, or hyphens."}
        >
          <Input
            id="permission-code"
            readOnly={isEditing}
            aria-readonly={isEditing || undefined}
            placeholder="e.g. inventory.reports.read"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            disabled={saving}
            className={isEditing ? "bg-muted/50 font-mono text-muted-foreground" : "font-mono"}
            {...register("code")}
            onChange={event => {
              if (isEditing) return
              setValue("code", event.target.value.toLowerCase(), { shouldDirty: true, shouldValidate: event.target.value.length > 0 })
            }}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Name" htmlFor="permission-name" error={errors.name?.message}>
            <Input id="permission-name" placeholder="e.g. Read inventory reports" disabled={saving} {...register("name")}/>
          </FormField>
          <FormField label="Module" htmlFor="permission-module" error={errors.module?.message}>
            <Input
              id="permission-module"
              list={moduleListId}
              placeholder="e.g. Inventory"
              autoComplete="off"
              disabled={saving}
              {...register("module")}
            />
            <datalist id={moduleListId}>
              {modules.map(module => <option key={module} value={module}/>)}
            </datalist>
          </FormField>
        </div>

        <FormField label="Description" htmlFor="permission-description" error={errors.description?.message}>
          <textarea
            id="permission-description"
            rows={3}
            placeholder="Explain what this permission allows."
            disabled={saving}
            className="min-h-20 w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30"
            {...register("description")}
          />
        </FormField>
      </FormGroup>

      <FormGroup title="Availability" description="Inactive permissions remain in the directory but cannot be assigned to roles or service accounts.">
        <div className="space-y-1">
          <Label htmlFor="permission-active" className="mb-0 inline-flex items-center gap-2 font-normal">
            {isSystem ? (
              <Checkbox id="permission-active" checked readOnly disabled aria-describedby="permission-active-help"/>
            ) : (
              <Checkbox id="permission-active" disabled={saving} {...register("isActive")}/>
            )}
            Active
          </Label>
          <p id="permission-active-help" className="text-xs text-muted-foreground">
            {isSystem
              ? "System permissions are always active."
              : "Custom permissions must be deactivated before they can be deleted."}
          </p>
        </div>
      </FormGroup>

      {error && <Alert variant="destructive">{error}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? (isEditing ? "Saving…" : "Creating…") : (isEditing ? "Save permission" : "Create permission")}
        </Button>
      </div>
    </form>
  </Dialog>
}
