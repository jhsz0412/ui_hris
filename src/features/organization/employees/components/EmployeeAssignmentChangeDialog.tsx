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
import { useDepartments } from "@/features/organization/departments/hooks/use-departments"
import { useEmploymentReferences } from "@/features/organization/employment/hooks/use-employment"
import {
  useChangeEmployeeAssignment,
  useEmployees,
} from "@/features/organization/employees/hooks/use-employees"
import {
  employeeAssignmentChangeSchema,
  formatEmployeeName,
  toEmployeeAssignmentPayload,
  type Employee,
  type EmployeeAssignmentChangeInput,
} from "@/features/organization/employees/schemas/employee-schema"
import { usePositions } from "@/features/organization/positions/hooks/use-positions"

const textareaClass =
  "w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30"

function defaults(employee: Employee): EmployeeAssignmentChangeInput {
  return {
    departmentId: employee.departmentId,
    positionId: employee.positionId,
    supervisorEmployeeId: employee.reportsToEmployeeId ?? "",
    employmentTypeId: employee.employmentTypeId ?? "",
    effectiveFrom: "",
    reason: "",
  }
}

export default function EmployeeAssignmentChangeDialog({
  employee,
  onClose,
  onSaved,
}: {
  employee: Employee
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const canReadDepartments = usePermission("departments.read")
  const canReadPositions = usePermission("positions.read")
  const canReadEmployment = usePermission("employment.read")
  const departmentsQuery = useDepartments(canReadDepartments)
  const positionsQuery = usePositions(canReadPositions)
  const { types: employmentTypesQuery } = useEmploymentReferences(canReadEmployment)
  const employeesQuery = useEmployees()
  const mutation = useChangeEmployeeAssignment()
  const saving = mutation.isPending

  const departmentOptions = useMemo(() => (departmentsQuery.data ?? [])
    .filter(item => item.isActive || item.id === employee.departmentId),
  [departmentsQuery.data, employee.departmentId])
  const positionOptions = useMemo(() => (positionsQuery.data ?? [])
    .filter(item => item.isActive || item.id === employee.positionId),
  [positionsQuery.data, employee.positionId])
  const employmentTypeOptions = useMemo(() => (employmentTypesQuery.data ?? [])
    .filter(item => item.isActive || item.id === employee.employmentTypeId),
  [employmentTypesQuery.data, employee.employmentTypeId])
  const supervisorOptions = useMemo(() => (employeesQuery.data ?? [])
    .filter(item => item.id !== employee.id),
  [employeesQuery.data, employee.id])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmployeeAssignmentChangeInput>({
    resolver: zodResolver(employeeAssignmentChangeSchema),
    defaultValues: defaults(employee),
  })

  async function submit(values: EmployeeAssignmentChangeInput) {
    try {
      await mutation.mutateAsync({
        id: employee.id,
        payload: toEmployeeAssignmentPayload(values, employee.rowVersion),
      })
      onSaved("Employment assignment updated.")
      onClose()
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  return <Dialog
    title="Change assignment"
    description={`Record an effective-dated assignment change for ${formatEmployeeName(employee)}. History is preserved.`}
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">New assignment</h3>
          <p className="text-xs text-muted-foreground">
            Choose at least one changed assignment field. The current assignment closes the day before the new effective date.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Department" htmlFor="employee-assignment-department"
            error={errors.departmentId?.message} required
            description={canReadDepartments
              ? "Inactive departments are kept only when already assigned."
              : "Loading department options requires departments.read; enter the department ID instead."}>
            {canReadDepartments ? (
              <Select id="employee-assignment-department" disabled={saving} {...register("departmentId")}>
                <option value="">Select a department</option>
                {departmentOptions.map(item => <option key={item.id} value={item.id}>
                  {item.code ? `${item.code} · ` : ""}{item.name}
                  {item.isActive ? "" : " (inactive)"}
                </option>)}
                {employee.departmentId &&
                  !departmentOptions.some(item => item.id === employee.departmentId) && (
                    <option value={employee.departmentId}>
                      {employee.departmentName ?? employee.departmentId} (current)
                    </option>
                  )}
              </Select>
            ) : (
              <Input id="employee-assignment-department" placeholder="Department GUID" disabled={saving}
                {...register("departmentId")}/>
            )}
          </FormField>
          <FormField label="Position" htmlFor="employee-assignment-position"
            error={errors.positionId?.message} required
            description={canReadPositions
              ? "Inactive positions are kept only when already assigned."
              : "Loading position options requires positions.read; enter the position ID instead."}>
            {canReadPositions ? (
              <Select id="employee-assignment-position" disabled={saving} {...register("positionId")}>
                <option value="">Select a position</option>
                {positionOptions.map(item => <option key={item.id} value={item.id}>
                  {item.code ? `${item.code} · ` : ""}{item.title}
                  {item.isActive ? "" : " (inactive)"}
                </option>)}
                {employee.positionId &&
                  !positionOptions.some(item => item.id === employee.positionId) && (
                    <option value={employee.positionId}>
                      {employee.positionName ?? employee.positionId} (current)
                    </option>
                  )}
              </Select>
            ) : (
              <Input id="employee-assignment-position" placeholder="Position GUID" disabled={saving}
                {...register("positionId")}/>
            )}
          </FormField>
          <FormField label="Immediate supervisor" htmlFor="employee-assignment-supervisor"
            error={errors.supervisorEmployeeId?.message}
            description="Leave blank for a top-level employee. Reporting cycles are rejected by the server.">
            <Select id="employee-assignment-supervisor" disabled={saving}
              {...register("supervisorEmployeeId")}>
              <option value="">No immediate supervisor</option>
              {supervisorOptions.map(item => <option key={item.id} value={item.id}>
                {formatEmployeeName(item)} ({item.employeeNumber})
              </option>)}
              {employee.reportsToEmployeeId &&
                !supervisorOptions.some(item => item.id === employee.reportsToEmployeeId) && (
                  <option value={employee.reportsToEmployeeId}>
                    {employee.supervisorName ?? employee.reportsToEmployeeId} (current)
                  </option>
                )}
            </Select>
          </FormField>
          <FormField label="Employment type" htmlFor="employee-assignment-employment-type"
            error={errors.employmentTypeId?.message} required
            description={canReadEmployment
              ? "Inactive employment types are kept only when already assigned."
              : "Loading employment type options requires employment.read; enter the employment type ID instead."}>
            {canReadEmployment ? (
              <Select id="employee-assignment-employment-type" disabled={saving}
                {...register("employmentTypeId")}>
                <option value="">Select an employment type</option>
                {employmentTypeOptions.map(item => <option key={item.id} value={item.id}>
                  {item.code ? `${item.code} · ` : ""}{item.name}
                  {item.isActive ? "" : " (inactive)"}
                </option>)}
                {employee.employmentTypeId &&
                  !employmentTypeOptions.some(item => item.id === employee.employmentTypeId) && (
                    <option value={employee.employmentTypeId}>
                      {employee.employmentTypeName ?? employee.employmentTypeId} (current)
                    </option>
                  )}
              </Select>
            ) : (
              <Input id="employee-assignment-employment-type" placeholder="Employment type GUID"
                disabled={saving} {...register("employmentTypeId")}/>
            )}
          </FormField>
          <FormField label="Assignment effective date" htmlFor="employee-assignment-effective-date"
            error={errors.effectiveFrom?.message} required
            description="Use a date after the current assignment start date and not in the future.">
            <Input id="employee-assignment-effective-date" type="date" disabled={saving}
              {...register("effectiveFrom")}/>
          </FormField>
        </div>
        <FormField label="Reason" htmlFor="employee-assignment-reason" error={errors.reason?.message} required>
          <textarea
            id="employee-assignment-reason"
            rows={3}
            maxLength={500}
            disabled={saving}
            placeholder="Explain why the employee is being reassigned."
            className={textareaClass}
            {...register("reason")}
          />
        </FormField>
      </section>

      {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save assignment"}
        </Button>
      </div>
    </form>
  </Dialog>
}
