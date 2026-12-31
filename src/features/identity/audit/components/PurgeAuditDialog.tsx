import { DialogActions } from "@/components/ui/dialog-actions"
import type { FormEvent } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { AlertTriangle } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { useDeleteAllAudit, usePurgeAudit } from "@/features/identity/audit/hooks/use-audit"
import {
  auditRetentionLabels,
  purgeFormSchema,
  type AuditRetentionUnit,
  type PurgeFormInput,
  type PurgeScope,
} from "@/features/identity/audit/schemas/audit-schema"

const scopeOptions: { value: PurgeScope; label: string }[] = [
  { value: "30-days", label: "Older than 30 days" },
  { value: "6-months", label: "Older than 6 months" },
  { value: "1-year", label: "Older than 1 year" },
  { value: "custom", label: "Custom period" },
  { value: "all", label: "All audit logs (permanent)" },
]

export default function PurgeAuditDialog({ onClose, onDone }: {
  onClose: () => void
  onDone: (message: string) => void
}) {
  const purge = usePurgeAudit()
  const deleteAll = useDeleteAllAudit()
  const saving = purge.isPending || deleteAll.isPending

  const { register, control, handleSubmit, formState: { errors } } = useForm<PurgeFormInput>({
    resolver: zodResolver(purgeFormSchema),
    defaultValues: { scope: "30-days", value: 30, unit: 1 },
  })
  const scope = useWatch({ control, name: "scope" })
  const isCustom = scope === "custom"
  const isAll = scope === "all"
  const error = purge.error?.message || deleteAll.error?.message

  async function submit(values: PurgeFormInput) {
    try {
      if (values.scope === "all") {
        const result = await deleteAll.mutateAsync()
        onDone(result.deleted > 0 ? `Deleted ${result.deleted} audit entries.` : "No audit entries to delete.")
        return
      }
      const target = values.scope === "30-days"
        ? { value: 30, unit: 1 as AuditRetentionUnit }
        : values.scope === "6-months"
          ? { value: 6, unit: 2 as AuditRetentionUnit }
          : values.scope === "1-year"
            ? { value: 1, unit: 3 as AuditRetentionUnit }
            : { value: values.value, unit: values.unit }
      const result = await purge.mutateAsync(target)
      const period = `${target.value} ${auditRetentionLabels[target.unit].toLowerCase()}`
      onDone(result.deleted > 0
        ? `Deleted ${result.deleted} audit ${result.deleted === 1 ? "entry" : "entries"} older than ${period}.`
        : `No audit entries older than ${period}.`)
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  function handleSubmitEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleSubmit(submit)(event)
  }

  return <Dialog
    title="Clean up audit logs"
    description="Permanently delete audit log records to reduce database storage."
    onClose={() => { if (!saving) onClose() }}
    size="md"
  >
    <form className="space-y-4" onSubmit={handleSubmitEvent}>
      <Alert variant={isAll ? "destructive" : "warning"} role="status" className="flex items-start gap-2 p-3">
        <span className="mt-0.5 shrink-0"><AlertTriangle size={15} aria-hidden="true"/></span>
        <span>{isAll
          ? "This permanently deletes every audit log record. A new purge event is recorded after the deletion."
          : "This permanently deletes matching audit log records. A new purge event is recorded after the deletion."}</span>
      </Alert>

      <FormField label="Cleanup option" htmlFor="purge-scope">
        <Select id="purge-scope" disabled={saving} {...register("scope")}>
          {scopeOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </Select>
      </FormField>

      {isCustom && <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Older than" htmlFor="purge-value" error={errors.value?.message}>
          <Input
            id="purge-value"
            type="number"
            min={1}
            max={3650}
            disabled={saving}
            {...register("value", { valueAsNumber: true })}
          />
        </FormField>
        <FormField label="Unit" htmlFor="purge-unit" error={errors.unit?.message}>
          <Select id="purge-unit" disabled={saving} {...register("unit", { valueAsNumber: true })}>
            {([1, 2, 3] as AuditRetentionUnit[]).map(unit => (
              <option key={unit} value={unit}>{auditRetentionLabels[unit]}</option>
            ))}
          </Select>
        </FormField>
      </div>}

      {error && <Alert variant="destructive">{error}</Alert>}

      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" variant="destructive" disabled={saving}>
          {saving ? "Deleting…" : isAll ? "Delete all logs" : "Delete old logs"}
        </Button>
      </DialogActions>
    </form>
  </Dialog>
}
