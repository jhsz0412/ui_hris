import { useMutation, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { createPosition, updatePosition } from "@/features/organization/positions/api/position-api"
import {
  departmentPositionsQueryKey,
  positionsQueryKey,
} from "@/features/organization/positions/hooks/query-keys"
import {
  positionFormSchema,
  type Position,
  type PositionFormInput,
  type PositionPayload,
} from "@/features/organization/positions/schemas/position-schema"

export default function PositionFormDialog({ position, onClose, onSaved }: {
  position?: Position
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const queryClient = useQueryClient()

  const { register, handleSubmit, formState: { errors } } = useForm<PositionFormInput>({
    resolver: zodResolver(positionFormSchema),
    defaultValues: {
      code: position?.code ?? "",
      title: position?.title ?? "",
      description: position?.description ?? "",
      jobLevel: position?.jobLevel ?? "",
      jobClassification: position?.jobClassification ?? "",
      isActive: position?.isActive ?? true,
    },
  })

  const save = useMutation({
    mutationFn: (values: PositionPayload) =>
      position ? updatePosition(position.id, values) : createPosition(values),
    onSuccess: created => {
      void queryClient.invalidateQueries({ queryKey: positionsQueryKey })
      void queryClient.invalidateQueries({ queryKey: departmentPositionsQueryKey })
      onSaved(position ? "Position updated." : `Position "${created.title}" created.`)
      onClose()
    },
  })
  const saving = save.isPending

  async function submit(values: PositionFormInput) {
    const payload: PositionPayload = {
      code: values.code.trim(),
      title: values.title.trim(),
      description: values.description.trim() || null,
      jobLevel: values.jobLevel.trim() || null,
      jobClassification: values.jobClassification.trim() || null,
      isActive: values.isActive,
      ...(position ? { rowVersion: position.rowVersion } : {}),
    }
    try {
      await save.mutateAsync(payload)
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  return <Dialog
    title={position ? "Edit position" : "New position"}
    description={position
      ? "Update position details, classification and status."
      : "Define a job position independently from departments and employees."}
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Position details</h3>
          <p className="text-xs text-muted-foreground">Use a unique code and job title. The same position can be assigned to multiple departments.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <FormField label="Position code" htmlFor="position-code" error={errors.code?.message} required>
            <Input id="position-code" placeholder="e.g. HR-OFFICER" autoComplete="off" disabled={saving} {...register("code")}/>
          </FormField>
          <FormField label="Job title" htmlFor="position-title" error={errors.title?.message} required>
            <Input id="position-title" placeholder="e.g. HR Officer" disabled={saving} {...register("title")}/>
          </FormField>
        </div>
        <FormField label="Description" htmlFor="position-description" error={errors.description?.message}>
          <textarea
            id="position-description"
            rows={3}
            maxLength={500}
            disabled={saving}
            placeholder="Summary of the role, responsibilities and scope."
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30"
            {...register("description")}
          />
        </FormField>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Classification</h3>
          <p className="text-xs text-muted-foreground">Optional job level and classification used for filtering and reporting.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Job level" htmlFor="position-level" error={errors.jobLevel?.message}>
            <Input id="position-level" placeholder="e.g. Level 2, Managerial" disabled={saving} {...register("jobLevel")}/>
          </FormField>
          <FormField label="Job classification" htmlFor="position-classification" error={errors.jobClassification?.message}>
            <Input id="position-classification" placeholder="e.g. Technical, Administrative" disabled={saving} {...register("jobClassification")}/>
          </FormField>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Status</h3>
          <p className="text-xs text-muted-foreground">Inactive positions stay available in history and cannot be assigned to departments or new employee assignments.</p>
        </div>
        <Label htmlFor="position-active" className="mb-0 flex h-8 items-center gap-2 font-normal">
          <Checkbox id="position-active" disabled={saving} {...register("isActive")}/> Active position
        </Label>
      </section>

      {save.error && <Alert variant="destructive">{save.error.message}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : position ? "Save position" : "Create position"}
        </Button>
      </div>
    </form>
  </Dialog>
}
