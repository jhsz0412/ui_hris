import { DialogActions } from "@/components/ui/dialog-actions"
import { useMemo, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
import { Info } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCreateUser } from "@/features/identity/users/hooks/use-users"
import {
  createUserSchema,
  type CreateUserInput,
} from "@/features/identity/users/schemas/user-schema"
import { getEmployees } from "@/features/organization/employees/api/employee-api"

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

export default function CreateUserDialog({ onClose, onCreated }: {
  onClose: () => void
  onCreated: (message: string) => void
}) {
  const canReadEmployees = usePermission("employees.read")
  const employees = useQuery({
    queryKey: ["organization", "employees"],
    queryFn: ({ signal }) => getEmployees(signal),
    enabled: canReadEmployees,
    retry: false,
  })
  const create = useCreateUser()
  const { register, control, handleSubmit, formState: { errors } } = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      username: "",
      password: "",
      email: "",
      employeeId: "",
      mustChangePassword: false,
      invite: false,
    },
  })
  const isInvite = useWatch({ control, name: "invite" })
  const saving = create.isPending
  const employeeOptions = useMemo(() => employees.data?.map(employee => ({ value: employee.id,
    label: `${employee.firstName} ${employee.lastName} · ${employee.employeeNumber}` })) ?? [], [employees.data])

  async function submit(values: CreateUserInput) {
    try {
      await create.mutateAsync(values)
      onCreated("User created.")
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  function handleSubmitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSubmit(submit)(event)
  }

  return <Dialog
    title="New user"
    description="Create a local password account or send an email invitation."
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmitEvent}>
      <Alert variant="info" role="status" className="flex items-start gap-2 p-3">
        <span className="mt-0.5 shrink-0"><Info size={15} aria-hidden="true"/></span>
        <span>New accounts start without roles. Assign role grants from the user's Manage dialog after creation.</span>
      </Alert>

      <FormGroup title="Account details" description="Choose a unique username and optional email address.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Username" htmlFor="new-username" error={errors.username?.message}>
            <Input id="new-username" autoComplete="off" disabled={saving} {...register("username")}/>
          </FormField>
          <FormField label="Email" htmlFor="new-email" error={errors.email?.message}>
            <Input id="new-email" type="email" disabled={saving} {...register("email")}/>
          </FormField>
          {!isInvite && <FormField
            label="Initial password (optional for SSO-only)"
            htmlFor="new-password"
            error={errors.password?.message}
            description="Use 12 to 128 characters when a password is provided."
            className="sm:col-span-2"
          >
            <Input id="new-password" type="password" autoComplete="new-password" disabled={saving} {...register("password")}/>
          </FormField>}
          <FormField
            label="Employee link (optional)"
            htmlFor="new-employee"
            error={errors.employeeId?.message}
            description={canReadEmployees && employees.isError ? "Could not load employees. You can enter an employee ID or leave this blank." : undefined}
            className="sm:col-span-2"
          >
            {canReadEmployees && employees.data ? (
              <Controller name="employeeId" control={control} render={({ field, fieldState }) => (
                <SearchableSelect id="new-employee" options={employeeOptions} value={field.value ?? ""}
                  onValueChange={field.onChange} onBlur={field.onBlur} ref={field.ref} disabled={saving}
                  invalid={fieldState.invalid} placeholder="Search by name or employee number"
                  emptyMessage={employeeOptions.length ? "No matching employees." : "No employees available."} />
              )} />
            ) : canReadEmployees && employees.isPending ? (
              <Input id="new-employee" placeholder="Loading employees…" disabled aria-busy="true" />
            ) : (
              <Input id="new-employee" placeholder="Employee GUID" disabled={saving} {...register("employeeId")}/>
            )}
          </FormField>
        </div>
      </FormGroup>

      <FormGroup title="Delivery and sign-in options">
        <div className="space-y-2">
          <Label htmlFor="new-invite" className="mb-0 flex items-center gap-2 font-normal">
            <Checkbox id="new-invite" disabled={saving} {...register("invite")}/> Send email invitation instead of password
          </Label>
          <Label htmlFor="new-must-change" className="mb-0 flex items-center gap-2 font-normal">
            <Checkbox id="new-must-change" disabled={saving} {...register("mustChangePassword")}/> Require password change on next login
          </Label>
        </div>
      </FormGroup>

      {create.error && <Alert variant="destructive">{create.error.message}</Alert>}

      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create user"}</Button>
      </DialogActions>
    </form>
  </Dialog>
}
