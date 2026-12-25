import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { createEmploymentStatus, updateEmploymentStatus } from "@/features/organization/employment/api/employment-api"
import { employmentStatusesQueryKey } from "@/features/organization/employment/hooks/query-keys"
import {
  employmentStatusFormSchema,
  type EmploymentStatus,
  type EmploymentStatusFormInput,
  type EmploymentStatusPayload,
} from "@/features/organization/employment/schemas/employment-schema"

export default function EmploymentStatusFormDialog({
  employmentStatus,
  statuses,
  onClose,
  onSaved,
}: {
  employmentStatus?: EmploymentStatus
  statuses: EmploymentStatus[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const [transitionIds, setTransitionIds] = useState<string[]>(() => employmentStatus?.allowedTransitionIds ?? [])

  const { register, handleSubmit, formState: { errors } } = useForm<EmploymentStatusFormInput>({
    resolver: zodResolver(employmentStatusFormSchema),
    defaultValues: {
      code: employmentStatus?.code ?? "",
      name: employmentStatus?.name ?? "",
      description: employmentStatus?.description ?? "",
      allowsAccess: employmentStatus?.allowsAccess ?? false,
      isActive: employmentStatus?.isActive ?? true,
      sortOrder: employmentStatus?.sortOrder ?? 0,
    },
  })

  const transitionOptions = statuses
    .filter(status => status.id !== employmentStatus?.id)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))

  const save = useMutation({
    mutationFn: (values: EmploymentStatusPayload) =>
      employmentStatus ? updateEmploymentStatus(employmentStatus.id, values) : createEmploymentStatus(values),
    onSuccess: created => {
      void queryClient.invalidateQueries({ queryKey: employmentStatusesQueryKey })
      onSaved(employmentStatus ? "Employment status updated." : `Employment status "${created.name}" created.`)
      onClose()
    },
  })
  const saving = save.isPending

  function toggleTransition(id: string, checked: boolean) {
    setTransitionIds(current =>
      checked ? [...new Set([...current, id])] : current.filter(value => value !== id))
  }

  async function submit(values: EmploymentStatusFormInput) {
    const payload: EmploymentStatusPayload = {
      code: values.code.trim(),
      name: values.name.trim(),
      description: values.description.trim() || null,
      allowsAccess: values.allowsAccess,
      isActive: values.isActive,
      sortOrder: values.sortOrder,
      allowedTransitionIds: transitionIds,
      ...(employmentStatus ? { rowVersion: employmentStatus.rowVersion } : {}),
    }
    try {
      await save.mutateAsync(payload)
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  return <Dialog
    title={employmentStatus ? "Edit employment status" : "New employment status"}
    description={employmentStatus
      ? "Update the employment status code, access, transitions and status."
      : "Create an employment status and define the statuses employees can move to."}
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Employment status details</h3>
          <p className="text-xs text-muted-foreground">Use a unique code and a clear name. Codes are matched without regard to case.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <FormField label="Status code" htmlFor="employment-status-code" error={errors.code?.message} required>
            <Input id="employment-status-code" placeholder="e.g. ACTIVE" autoComplete="off" disabled={saving} {...register("code")}/>
          </FormField>
          <FormField label="Employment status name" htmlFor="employment-status-name" error={errors.name?.message} required>
            <Input id="employment-status-name" placeholder="e.g. Active" disabled={saving} {...register("name")}/>
          </FormField>
        </div>
        <FormField label="Description" htmlFor="employment-status-description" error={errors.description?.message}>
          <textarea
            id="employment-status-description"
            rows={3}
            maxLength={500}
            disabled={saving}
            placeholder="Describe when this employment status applies."
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30"
            {...register("description")}
          />
        </FormField>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Access and status</h3>
          <p className="text-xs text-muted-foreground">
            Statuses that allow access count as active employment. Inactive statuses stay in history and cannot be assigned
            to new employee records. Statuses used by active employees cannot be deactivated.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <FormField label="Sort order" htmlFor="employment-status-sort" error={errors.sortOrder?.message}>
            <Input id="employment-status-sort" type="number" min={0} max={100000} disabled={saving}
              {...register("sortOrder", { valueAsNumber: true })}/>
          </FormField>
          <div className="flex flex-col gap-2">
            <Label htmlFor="employment-status-access" className="mb-0 flex h-8 items-center gap-2 font-normal">
              <Checkbox id="employment-status-access" disabled={saving} {...register("allowsAccess")}/> Allows system access
            </Label>
            <Label htmlFor="employment-status-active" className="mb-0 flex h-8 items-center gap-2 font-normal">
              <Checkbox id="employment-status-active" disabled={saving} {...register("isActive")}/> Active employment status
            </Label>
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Allowed transitions</h3>
          <p className="text-xs text-muted-foreground">
            Choose the statuses an employee can move to from this status. Employees cannot move to a status that is not
            listed here. A status cannot transition to itself.
          </p>
        </div>
        {transitionOptions.length
          ? <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-2">
            {transitionOptions.map(status =>
              <Label key={status.id} htmlFor={`transition-${status.id}`} className="mb-0 flex items-center gap-2 font-normal">
                <Checkbox
                  id={`transition-${status.id}`}
                  checked={transitionIds.includes(status.id)}
                  disabled={saving}
                  onChange={event => toggleTransition(status.id, event.target.checked)}
                />
                <span className="min-w-0 truncate">
                  <span className="font-mono text-[11px] text-muted-foreground">{status.code}</span>{" "}
                  {status.name}
                  {!status.isActive && <span className="text-muted-foreground"> (inactive)</span>}
                </span>
              </Label>)}
          </div>
          : <p className="text-sm text-muted-foreground">No other employment statuses are available yet.</p>}
      </section>

      {save.error && <Alert variant="destructive">{save.error.message}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : employmentStatus ? "Save employment status" : "Create employment status"}
        </Button>
      </div>
    </form>
  </Dialog>
}
