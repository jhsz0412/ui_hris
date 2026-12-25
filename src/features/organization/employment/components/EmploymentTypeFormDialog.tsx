import { useMutation, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { createEmploymentType, updateEmploymentType } from "@/features/organization/employment/api/employment-api"
import { employmentTypesQueryKey } from "@/features/organization/employment/hooks/query-keys"
import {
  employmentTypeFormSchema,
  type EmploymentType,
  type EmploymentTypeFormInput,
  type EmploymentTypePayload,
} from "@/features/organization/employment/schemas/employment-schema"

export default function EmploymentTypeFormDialog({ employmentType, onClose, onSaved }: {
  employmentType?: EmploymentType
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const queryClient = useQueryClient()

  const { register, handleSubmit, formState: { errors } } = useForm<EmploymentTypeFormInput>({
    resolver: zodResolver(employmentTypeFormSchema),
    defaultValues: {
      code: employmentType?.code ?? "",
      name: employmentType?.name ?? "",
      description: employmentType?.description ?? "",
      isActive: employmentType?.isActive ?? true,
      sortOrder: employmentType?.sortOrder ?? 0,
    },
  })

  const save = useMutation({
    mutationFn: (values: EmploymentTypePayload) =>
      employmentType ? updateEmploymentType(employmentType.id, values) : createEmploymentType(values),
    onSuccess: created => {
      void queryClient.invalidateQueries({ queryKey: employmentTypesQueryKey })
      onSaved(employmentType ? "Employment type updated." : `Employment type "${created.name}" created.`)
      onClose()
    },
  })
  const saving = save.isPending

  async function submit(values: EmploymentTypeFormInput) {
    const payload: EmploymentTypePayload = {
      code: values.code.trim(),
      name: values.name.trim(),
      description: values.description.trim() || null,
      isActive: values.isActive,
      sortOrder: values.sortOrder,
      ...(employmentType ? { rowVersion: employmentType.rowVersion } : {}),
    }
    try {
      await save.mutateAsync(payload)
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  return <Dialog
    title={employmentType ? "Edit employment type" : "New employment type"}
    description={employmentType
      ? "Update the employment type code, name, display order and status."
      : "Create an employment type used to classify employee records."}
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Employment type details</h3>
          <p className="text-xs text-muted-foreground">Use a unique code and a clear name. Codes are matched without regard to case.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <FormField label="Type code" htmlFor="employment-type-code" error={errors.code?.message} required>
            <Input id="employment-type-code" placeholder="e.g. PERMANENT" autoComplete="off" disabled={saving} {...register("code")}/>
          </FormField>
          <FormField label="Employment type name" htmlFor="employment-type-name" error={errors.name?.message} required>
            <Input id="employment-type-name" placeholder="e.g. Permanent" disabled={saving} {...register("name")}/>
          </FormField>
        </div>
        <FormField label="Description" htmlFor="employment-type-description" error={errors.description?.message}>
          <textarea
            id="employment-type-description"
            rows={3}
            maxLength={500}
            disabled={saving}
            placeholder="Describe how this employment type is used."
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30"
            {...register("description")}
          />
        </FormField>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Display and status</h3>
          <p className="text-xs text-muted-foreground">
            Lower sort numbers appear first. Inactive types stay in history and cannot be assigned to new employee records.
            Types held by active employees cannot be deactivated.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <FormField label="Sort order" htmlFor="employment-type-sort" error={errors.sortOrder?.message}>
            <Input id="employment-type-sort" type="number" min={0} max={100000} disabled={saving}
              {...register("sortOrder", { valueAsNumber: true })}/>
          </FormField>
          <Label htmlFor="employment-type-active" className="mb-0 flex h-8 items-center gap-2 font-normal">
            <Checkbox id="employment-type-active" disabled={saving} {...register("isActive")}/> Active employment type
          </Label>
        </div>
      </section>

      {save.error && <Alert variant="destructive">{save.error.message}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : employmentType ? "Save employment type" : "Create employment type"}
        </Button>
      </div>
    </form>
  </Dialog>
}
