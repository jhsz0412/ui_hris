import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import type { FormEvent } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { useAuditRetention, useUpdateAuditRetention } from "@/features/identity/audit/hooks/use-audit"
import {
  auditRetentionLabels,
  retentionFormSchema,
  type AuditRetention,
  type AuditRetentionUnit,
  type RetentionFormInput,
} from "@/features/identity/audit/schemas/audit-schema"

function RetentionForm({ policy, onClose, onSaved }: {
  policy: AuditRetention
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const update = useUpdateAuditRetention()
  const saving = update.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<RetentionFormInput>({
    resolver: zodResolver(retentionFormSchema),
    defaultValues: {
      isEnabled: policy.isEnabled,
      value: policy.value,
      unit: policy.unit,
    },
  })

  async function submit(values: RetentionFormInput) {
    try {
      await update.mutateAsync({
        isEnabled: values.isEnabled,
        value: values.value,
        unit: values.unit,
        rowVersion: policy.rowVersion,
      })
      onSaved("Retention settings updated.")
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  function handleSubmitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSubmit(submit)(event)
  }

  return <form className="space-y-4" onSubmit={handleSubmitEvent}>
    <section className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Automatic deletion</h3>
        <p className="text-xs text-muted-foreground">
          The background cleanup checks every 6 hours and deletes audit entries older than the selected period.
        </p>
      </div>
      <Label htmlFor="retention-enabled" className="mb-0 inline-flex items-center gap-2 font-normal">
        <Checkbox id="retention-enabled" disabled={saving} {...register("isEnabled")}/> Enable automatic deletion
      </Label>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Delete logs older than" htmlFor="retention-value" error={errors.value?.message}>
          <Input
            id="retention-value"
            type="number"
            min={1}
            max={3650}
            disabled={saving}
            {...register("value", { valueAsNumber: true })}
          />
        </FormField>
        <FormField label="Unit" htmlFor="retention-unit" error={errors.unit?.message}>
          <Select id="retention-unit" disabled={saving} {...register("unit", { valueAsNumber: true })}>
            {([1, 2, 3] as AuditRetentionUnit[]).map(unit => (
              <option key={unit} value={unit}>{auditRetentionLabels[unit]}</option>
            ))}
          </Select>
        </FormField>
      </div>
      <p className="text-xs text-muted-foreground">
        Examples: 30 days, 6 months, or 1 year. Disable automatic deletion to keep logs until manual cleanup.
      </p>
    </section>

    {policy.lastCleanedAtUtc && <Alert variant="info" role="status" className="p-3">
      Last cleanup: {new Date(policy.lastCleanedAtUtc).toLocaleString()} · deleted {policy.lastDeletedCount ?? 0} entries.
    </Alert>}

    {update.error && <Alert variant="destructive">{update.error.message}</Alert>}

    <DialogActions>
      <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
      <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save retention settings"}</Button>
    </DialogActions>
  </form>
}

export default function RetentionSettingsDialog({ onClose, onSaved }: {
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const retention = useAuditRetention(true)

  return <Dialog
    title="Retention settings"
    description="Set how long identity audit logs are kept before automatic deletion."
    onClose={onClose}
    size="md"
  >
    {retention.isPending ? <LoadingState className="p-0">Loading retention settings…</LoadingState> :
      retention.isError ? <div className="space-y-3">
        <Alert variant="destructive">{retention.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => void retention.refetch()} disabled={retention.isFetching}>
          Retry
        </Button>
      </div> :
      <RetentionForm
        key={`${retention.data.rowVersion}-${retention.data.value}-${retention.data.unit}-${retention.data.isEnabled}`}
        policy={retention.data}
        onClose={onClose}
        onSaved={onSaved}
      />}
  </Dialog>
}
