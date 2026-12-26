import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useEmploymentReferences } from "@/features/organization/employment/hooks/use-employment"
import { useChangeEmployeeEmploymentStatus } from "@/features/organization/employees/hooks/use-employees"
import {
  employeeEmploymentStatusChangeSchema,
  formatEmployeeName,
  toEmploymentStatusChangePayload,
  type Employee,
  type EmployeeEmploymentStatusChangeInput,
} from "@/features/organization/employees/schemas/employee-schema"

const textareaClass =
  "w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30"

function defaults(): EmployeeEmploymentStatusChangeInput {
  return {
    employmentStatusId: "",
    effectiveDate: "",
    reason: "",
  }
}

export default function EmployeeEmploymentStatusChangeDialog({
  employee,
  onClose,
  onSaved,
}: {
  employee: Employee
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const canReadEmployment = usePermission("employment.read")
  const { statuses: employmentStatusesQuery } = useEmploymentReferences(canReadEmployment)
  const mutation = useChangeEmployeeEmploymentStatus()
  const saving = mutation.isPending

  const statusOptions = useMemo(() => {
    const statuses = employmentStatusesQuery.data ?? []
    const current = statuses.find(status => status.id === employee.employmentStatusId)
    const allowed = new Set(current?.allowedTransitionIds ?? [])
    return statuses
      .filter(status => status.id !== employee.employmentStatusId && status.isActive && allowed.has(status.id))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code) || a.name.localeCompare(b.name))
  }, [employmentStatusesQuery.data, employee.employmentStatusId])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmployeeEmploymentStatusChangeInput>({
    resolver: zodResolver(employeeEmploymentStatusChangeSchema),
    defaultValues: defaults(),
  })

  async function submit(values: EmployeeEmploymentStatusChangeInput) {
    try {
      await mutation.mutateAsync({
        id: employee.id,
        payload: toEmploymentStatusChangePayload(values, employee.rowVersion),
      })
      onSaved("Employment status updated.")
      onClose()
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  const currentStatusName = employee.employmentStatusName ?? employee.employmentStatusId

  return <Dialog
    title="Change employment status"
    description={`Record an effective-dated status change for ${formatEmployeeName(employee)}. History is preserved.`}
    onClose={() => { if (!saving) onClose() }}
    size="md"
  >
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Employment status change</h3>
          <p className="text-xs text-muted-foreground">Current status: {currentStatusName}</p>
        </div>
        <FormField label="Employment status" htmlFor="employee-status-change-status"
          error={errors.employmentStatusId?.message} required
          description={canReadEmployment
            ? statusOptions.length > 0
              ? "Only active statuses allowed from the current status can be selected."
              : "No active allowed transitions are available from the current employment status."
            : "Loading employment status options requires employment.read; enter the employment status ID instead."}>
          {canReadEmployment ? (
            <Select id="employee-status-change-status" disabled={saving} {...register("employmentStatusId")}>
              <option value="">Select an employment status</option>
              {statusOptions.map(item => <option key={item.id} value={item.id}>
                {item.code ? `${item.code} · ` : ""}{item.name}
              </option>)}
            </Select>
          ) : (
            <Input id="employee-status-change-status" placeholder="Employment status GUID" disabled={saving}
              {...register("employmentStatusId")}/>
          )}
        </FormField>
        <FormField label="Status effective date" htmlFor="employee-status-change-effective-date"
          error={errors.effectiveDate?.message} required
          description="Use a date on or after the employment start and latest status date. Future dates are unavailable.">
          <Input id="employee-status-change-effective-date" type="date" disabled={saving}
            {...register("effectiveDate")}/>
        </FormField>
        <FormField label="Reason" htmlFor="employee-status-change-reason" error={errors.reason?.message} required>
          <textarea
            id="employee-status-change-reason"
            rows={3}
            maxLength={500}
            disabled={saving}
            placeholder="Explain why the employment status is changing."
            className={textareaClass}
            {...register("reason")}
          />
        </FormField>
      </section>

      {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save employment status"}
        </Button>
      </div>
    </form>
  </Dialog>
}
