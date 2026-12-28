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
import {
  selectableEmploymentStatuses,
  useEmploymentReferences,
} from "@/features/organization/employment/hooks/use-employment"
import {
  useEmployees,
  useSaveEmployee,
  useSeparationReasons,
  useWorkLocations,
} from "@/features/organization/employees/hooks/use-employees"
import {
  employeeFormSchema,
  formatEmployeeName,
  toEmployeePayload,
  type Employee,
  type EmployeeFormInput,
} from "@/features/organization/employees/schemas/employee-schema"
import { usePositions } from "@/features/organization/positions/hooks/use-positions"

function defaults(employee?: Employee): EmployeeFormInput {
  return {
    employeeNumber: employee?.employeeNumber ?? "",
    firstName: employee?.firstName ?? "",
    middleName: employee?.middleName ?? "",
    lastName: employee?.lastName ?? "",
    nameSuffix: employee?.nameSuffix ?? "",
    preferredName: employee?.preferredName ?? "",
    dateOfBirth: employee?.dateOfBirth ?? "",
    sexCode: employee?.sexCode ?? "",
    civilStatusCode: employee?.civilStatusCode ?? "",
    nationalityCode: employee?.nationalityCode ?? "",
    workEmail: employee?.workEmail ?? "",
    workPhone: employee?.workPhone ?? "",
    workPhoneExtension: employee?.workPhoneExtension ?? "",
    profilePhoto: employee?.profilePhoto ?? "",
    biometricsId: employee?.biometricsId ?? "",
    departmentId: employee?.departmentId ?? "",
    positionId: employee?.positionId ?? "",
    reportsToEmployeeId: employee?.reportsToEmployeeId ?? "",
    workLocationId: employee?.workLocationId ?? "",
    employmentTypeId: employee?.employmentTypeId ?? "",
    employmentStatusId: employee?.employmentStatusId ?? "",
    originalHireDate: employee?.originalHireDate ?? "",
    currentEmploymentStartDate: employee?.currentEmploymentStartDate ?? "",
    regularizationDate: employee?.regularizationDate ?? "",
    separationDate: employee?.separationDate ?? "",
    separationReasonId: employee?.separationReasonId ?? "",
  }
}

export default function EmployeeFormDialog({
  employee,
  onClose,
  onSaved,
}: {
  employee?: Employee
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const canReadDepartments = usePermission("departments.read")
  const canReadPositions = usePermission("positions.read")
  const canReadEmployment = usePermission("employment.read")
  const departmentsQuery = useDepartments(canReadDepartments)
  const positionsQuery = usePositions(canReadPositions)
  const { types: employmentTypesQuery, statuses: employmentStatusesQuery } = useEmploymentReferences(true)
  const workLocationsQuery = useWorkLocations()
  const separationReasonsQuery = useSeparationReasons()
  const employeesQuery = useEmployees()
  const save = useSaveEmployee()
  const saving = save.isPending

  const departmentOptions = useMemo(() => (departmentsQuery.data ?? [])
    .filter(item => item.isActive || item.id === employee?.departmentId), [departmentsQuery.data, employee?.departmentId])
  const positionOptions = useMemo(() => (positionsQuery.data ?? [])
    .filter(item => item.isActive || item.id === employee?.positionId), [positionsQuery.data, employee?.positionId])
  const employmentTypeOptions = useMemo(() => (employmentTypesQuery.data ?? [])
    .filter(item => item.isActive || item.id === employee?.employmentTypeId),
    [employmentTypesQuery.data, employee?.employmentTypeId])
  const employmentStatusOptions = useMemo(() => selectableEmploymentStatuses(
    employmentStatusesQuery.data ?? [], employee?.employmentStatusId),
    [employmentStatusesQuery.data, employee?.employmentStatusId])
  const workLocations = workLocationsQuery.data ?? []
  const separationReasons = separationReasonsQuery.data ?? []
  const supervisorOptions = useMemo(() => (employeesQuery.data ?? [])
    .filter(item => item.id !== employee?.id), [employeesQuery.data, employee?.id])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmployeeFormInput>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: defaults(employee),
  })

  async function submit(values: EmployeeFormInput) {
    try {
      const saved = await save.mutateAsync({
        id: employee?.id,
        values: toEmployeePayload(values, employee?.rowVersion),
      })
      onSaved(employee ? "Employee updated." : `Employee "${formatEmployeeName(saved)}" created.`)
      onClose()
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  return <Dialog
    title={employee ? "Edit employee" : "New employee"}
    description={employee
      ? "Update the employee master record, assignments, dates and personal details."
      : "Register a new employee master record."}
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Employee identity</h3>
          <p className="text-xs text-muted-foreground">Use a unique employee number and the employee's legal name.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Employee number" htmlFor="employee-number" error={errors.employeeNumber?.message} required>
            <Input id="employee-number" placeholder="e.g. EMP-0001" autoComplete="off" disabled={saving}
              {...register("employeeNumber")}/>
          </FormField>
          <FormField label="Preferred name" htmlFor="employee-preferred-name" error={errors.preferredName?.message}>
            <Input id="employee-preferred-name" placeholder="Optional" disabled={saving} {...register("preferredName")}/>
          </FormField>
          <FormField label="First name" htmlFor="employee-first-name" error={errors.firstName?.message} required>
            <Input id="employee-first-name" disabled={saving} {...register("firstName")}/>
          </FormField>
          <FormField label="Middle name" htmlFor="employee-middle-name" error={errors.middleName?.message}>
            <Input id="employee-middle-name" disabled={saving} {...register("middleName")}/>
          </FormField>
          <FormField label="Last name" htmlFor="employee-last-name" error={errors.lastName?.message} required>
            <Input id="employee-last-name" disabled={saving} {...register("lastName")}/>
          </FormField>
          <FormField label="Name suffix" htmlFor="employee-name-suffix" error={errors.nameSuffix?.message}>
            <Input id="employee-name-suffix" placeholder="e.g. Jr., III" disabled={saving} {...register("nameSuffix")}/>
          </FormField>
        </div>
        <FormField label="Profile photo" htmlFor="employee-profile-photo" error={errors.profilePhoto?.message}
          description="Optional image URL or stored photo path (up to 500 characters).">
          <Input id="employee-profile-photo" placeholder="https://… or /photos/employee.png" disabled={saving}
            {...register("profilePhoto")}/>
        </FormField>
        <FormField label="Biometrics ID" htmlFor="employee-biometrics-id" error={errors.biometricsId?.message}
          description="Optional biometric employee code (up to 50 characters). Leading zeros are preserved; an ID cannot be reused for another employee.">
          <Input id="employee-biometrics-id" placeholder="e.g. 000123" autoComplete="off" disabled={saving}
            {...register("biometricsId")}/>
        </FormField>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Contact details</h3>
          <p className="text-xs text-muted-foreground">Work contact information for the directory.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Work email" htmlFor="employee-work-email" error={errors.workEmail?.message}>
            <Input id="employee-work-email" type="email" disabled={saving} {...register("workEmail")}/>
          </FormField>
          <FormField label="Work phone" htmlFor="employee-work-phone" error={errors.workPhone?.message}>
            <Input id="employee-work-phone" disabled={saving} {...register("workPhone")}/>
          </FormField>
          <FormField label="Work phone extension" htmlFor="employee-work-phone-extension"
            error={errors.workPhoneExtension?.message}>
            <Input id="employee-work-phone-extension" disabled={saving} {...register("workPhoneExtension")}/>
          </FormField>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Employment assignment</h3>
          <p className="text-xs text-muted-foreground">
            Assign an active department, a compatible position, reporting line and employment classification.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Department" htmlFor="employee-department" error={errors.departmentId?.message} required
            description={canReadDepartments
              ? "Inactive departments are kept only when already assigned."
              : "Loading department options requires departments.read; enter the department ID instead."}>
            {canReadDepartments ? (
              <Select id="employee-department" disabled={saving} {...register("departmentId")}>
                <option value="">Select a department</option>
                {departmentOptions.map(item => <option key={item.id} value={item.id}>
                  {item.code ? `${item.code} · ` : ""}{item.name}{item.isActive ? "" : " (inactive)"}
                </option>)}
                {employee?.departmentId && !departmentOptions.some(item => item.id === employee.departmentId) && (
                  <option value={employee.departmentId}>
                    {employee.departmentName ?? employee.departmentId} (current)
                  </option>
                )}
              </Select>
            ) : (
              <Input id="employee-department" placeholder="Department GUID" disabled={saving}
                {...register("departmentId")}/>
            )}
          </FormField>
          <FormField label="Position" htmlFor="employee-position" error={errors.positionId?.message} required
            description={canReadPositions
              ? "Inactive positions are kept only when already assigned."
              : "Loading position options requires positions.read; enter the position ID instead."}>
            {canReadPositions ? (
              <Select id="employee-position" disabled={saving} {...register("positionId")}>
                <option value="">Select a position</option>
                {positionOptions.map(item => <option key={item.id} value={item.id}>
                  {item.code ? `${item.code} · ` : ""}{item.title}{item.isActive ? "" : " (inactive)"}
                </option>)}
                {employee?.positionId && !positionOptions.some(item => item.id === employee.positionId) && (
                  <option value={employee.positionId}>
                    {employee.positionName ?? employee.positionId} (current)
                  </option>
                )}
              </Select>
            ) : (
              <Input id="employee-position" placeholder="Position GUID" disabled={saving}
                {...register("positionId")}/>
            )}
          </FormField>
          <FormField label="Immediate supervisor" htmlFor="employee-supervisor"
            error={errors.reportsToEmployeeId?.message}
            description="Leave blank for a top-level employee. Reporting cycles are rejected by the server.">
            <Select id="employee-supervisor" disabled={saving} {...register("reportsToEmployeeId")}>
              <option value="">No immediate supervisor</option>
              {supervisorOptions.map(item => <option key={item.id} value={item.id}>
                {formatEmployeeName(item)} ({item.employeeNumber})
              </option>)}
              {employee?.reportsToEmployeeId &&
                !supervisorOptions.some(item => item.id === employee.reportsToEmployeeId) && (
                  <option value={employee.reportsToEmployeeId}>
                    {employee.supervisorName ?? employee.reportsToEmployeeId} (current)
                  </option>
                )}
            </Select>
          </FormField>
          <FormField label="Work location" htmlFor="employee-work-location" error={errors.workLocationId?.message}>
            <Select id="employee-work-location" disabled={saving} {...register("workLocationId")}>
              <option value="">No work location</option>
              {workLocations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              {employee?.workLocationId && !workLocations.some(item => item.id === employee.workLocationId) && (
                <option value={employee.workLocationId}>
                  {employee.workLocationName ?? employee.workLocationId} (current)
                </option>
              )}
            </Select>
          </FormField>
          <FormField label="Employment type" htmlFor="employee-employment-type"
            error={errors.employmentTypeId?.message} required
            description={canReadEmployment
              ? "Inactive employment types are kept only when already assigned."
              : "Loading employment type options requires employment.read; enter the employment type ID instead."}>
            {canReadEmployment ? (
              <Select id="employee-employment-type" disabled={saving} {...register("employmentTypeId")}>
                <option value="">Select an employment type</option>
                {employmentTypeOptions.map(item => <option key={item.id} value={item.id}>
                  {item.code ? `${item.code} · ` : ""}{item.name}{item.isActive ? "" : " (inactive)"}
                </option>)}
                {employee?.employmentTypeId &&
                  !employmentTypeOptions.some(item => item.id === employee.employmentTypeId) && (
                    <option value={employee.employmentTypeId}>
                      {employee.employmentTypeName ?? employee.employmentTypeId} (current)
                    </option>
                  )}
              </Select>
            ) : (
              <Input id="employee-employment-type" placeholder="Employment type GUID" disabled={saving}
                {...register("employmentTypeId")}/>
            )}
          </FormField>
          <FormField label="Employment status" htmlFor="employee-employment-status"
            error={errors.employmentStatusId?.message} required
            description={canReadEmployment
              ? "Only active allowed transitions from the current status can be selected."
              : "Loading employment status options requires employment.read; enter the employment status ID instead."}>
            {canReadEmployment ? (
              <Select id="employee-employment-status" disabled={saving} {...register("employmentStatusId")}>
                <option value="">Select an employment status</option>
                {employmentStatusOptions.map(item => <option key={item.id} value={item.id}>
                  {item.code ? `${item.code} · ` : ""}{item.name}{item.isActive ? "" : " (inactive)"}
                </option>)}
                {employee?.employmentStatusId &&
                  !employmentStatusOptions.some(item => item.id === employee.employmentStatusId) && (
                    <option value={employee.employmentStatusId}>
                      {employee.employmentStatusName ?? employee.employmentStatusId} (current)
                    </option>
                  )}
              </Select>
            ) : (
              <Input id="employee-employment-status" placeholder="Employment status GUID" disabled={saving}
                {...register("employmentStatusId")}/>
            )}
          </FormField>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Employment dates</h3>
          <p className="text-xs text-muted-foreground">
            The current employment start date cannot precede the original hire date. A separation reason requires a separation date.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Original hire date" htmlFor="employee-original-hire-date"
            error={errors.originalHireDate?.message} required>
            <Input id="employee-original-hire-date" type="date" disabled={saving} {...register("originalHireDate")}/>
          </FormField>
          <FormField label="Current employment start date" htmlFor="employee-current-start-date"
            error={errors.currentEmploymentStartDate?.message} required>
            <Input id="employee-current-start-date" type="date" disabled={saving}
              {...register("currentEmploymentStartDate")}/>
          </FormField>
          <FormField label="Regularization date" htmlFor="employee-regularization-date"
            error={errors.regularizationDate?.message}>
            <Input id="employee-regularization-date" type="date" disabled={saving} {...register("regularizationDate")}/>
          </FormField>
          <FormField label="Separation date" htmlFor="employee-separation-date" error={errors.separationDate?.message}>
            <Input id="employee-separation-date" type="date" disabled={saving} {...register("separationDate")}/>
          </FormField>
          <FormField label="Separation reason" htmlFor="employee-separation-reason"
            error={errors.separationReasonId?.message}>
            <Select id="employee-separation-reason" disabled={saving} {...register("separationReasonId")}>
              <option value="">No separation reason</option>
              {separationReasons.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              {employee?.separationReasonId &&
                !separationReasons.some(item => item.id === employee.separationReasonId) && (
                  <option value={employee.separationReasonId}>
                    {employee.separationReasonName ?? employee.separationReasonId} (current)
                  </option>
                )}
            </Select>
          </FormField>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Personal information</h3>
          <p className="text-xs text-muted-foreground">
            These legacy personal fields are protected by employees.private and are replaced on save.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Date of birth" htmlFor="employee-date-of-birth" error={errors.dateOfBirth?.message}>
            <Input id="employee-date-of-birth" type="date" disabled={saving} {...register("dateOfBirth")}/>
          </FormField>
          <FormField label="Sex code" htmlFor="employee-sex-code" error={errors.sexCode?.message}>
            <Input id="employee-sex-code" placeholder="Optional" disabled={saving} {...register("sexCode")}/>
          </FormField>
          <FormField label="Civil status code" htmlFor="employee-civil-status-code"
            error={errors.civilStatusCode?.message}>
            <Input id="employee-civil-status-code" placeholder="Optional" disabled={saving}
              {...register("civilStatusCode")}/>
          </FormField>
          <FormField label="Nationality code" htmlFor="employee-nationality-code"
            error={errors.nationalityCode?.message} description="Up to 3 characters, e.g. PHL.">
            <Input id="employee-nationality-code" placeholder="Optional" disabled={saving}
              {...register("nationalityCode")}/>
          </FormField>
        </div>
      </section>

      {save.error && <Alert variant="destructive">{save.error.message}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : employee ? "Save employee" : "Create employee"}
        </Button>
      </div>
    </form>
  </Dialog>
}
