import { z } from "zod"

export const employeeSchema = z.object({
  id: z.string(),
  companyId: z.string().optional(),
  personId: z.string().optional(),
  employeeNumber: z.string(),
  firstName: z.string(),
  middleName: z.string().nullable().optional(),
  lastName: z.string(),
  nameSuffix: z.string().nullable().optional(),
  preferredName: z.string().nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  sexCode: z.string().nullable().optional(),
  civilStatusCode: z.string().nullable().optional(),
  nationalityCode: z.string().nullable().optional(),
  workEmail: z.string().nullable().optional(),
  workPhone: z.string().nullable().optional(),
  workPhoneExtension: z.string().nullable().optional(),
  profilePhoto: z.string().nullable().optional(),
  biometricsId: z.string().nullable().optional(),
  departmentId: z.string().default(""),
  positionId: z.string().default(""),
  reportsToEmployeeId: z.string().nullable().optional(),
  workLocationId: z.string().nullable().optional(),
  employmentTypeId: z.string().optional(),
  employmentStatusId: z.string().optional(),
  originalHireDate: z.string().default(""),
  currentEmploymentStartDate: z.string().default(""),
  regularizationDate: z.string().nullable().optional(),
  separationDate: z.string().nullable().optional(),
  separationReasonId: z.string().nullable().optional(),
  employmentTypeName: z.string().nullable().optional(),
  employmentStatusName: z.string().nullable().optional(),
  isArchived: z.boolean().default(false),
  rowVersion: z.string().default(""),
  departmentName: z.string().nullable().optional(),
  positionName: z.string().nullable().optional(),
  supervisorName: z.string().nullable().optional(),
  workLocationName: z.string().nullable().optional(),
  separationReasonName: z.string().nullable().optional(),
  createdAtUtc: z.string().optional(),
  updatedAtUtc: z.string().nullable().optional(),
  archivedAtUtc: z.string().nullable().optional(),
  createdByUserId: z.string().nullable().optional(),
  updatedByUserId: z.string().nullable().optional(),
  archivedByUserId: z.string().nullable().optional(),
})
export type Employee = z.infer<typeof employeeSchema>

export const employeePageSchema = z.object({
  items: z.array(employeeSchema),
  total: z.number().int().nonnegative(),
})
export type EmployeePage = z.infer<typeof employeePageSchema>

export const employeeAssignmentSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  departmentId: z.string(),
  departmentName: z.string().nullable().optional(),
  positionId: z.string(),
  positionName: z.string().nullable().optional(),
  supervisorEmployeeId: z.string().nullable().optional(),
  supervisorName: z.string().nullable().optional(),
  employmentTypeId: z.string(),
  employmentTypeName: z.string().nullable().optional(),
  effectiveFrom: z.string(),
  effectiveTo: z.string().nullable().optional(),
  isCurrent: z.boolean().default(false),
  isPrimary: z.boolean().default(true),
  reason: z.string(),
  changedByUserId: z.string().nullable().optional(),
  personnelActionId: z.string().nullable().optional(),
  createdAtUtc: z.string(),
  rowVersion: z.string().default(""),
})
export type EmployeeAssignment = z.infer<typeof employeeAssignmentSchema>

export const employeeEmploymentHistorySchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  previousStatusId: z.string().nullable().optional(),
  previousStatusName: z.string().nullable().optional(),
  newStatusId: z.string(),
  newStatusName: z.string().nullable().optional(),
  effectiveDate: z.string(),
  reason: z.string(),
  changedByUserId: z.string().nullable().optional(),
  personnelActionId: z.string().nullable().optional(),
  createdAtUtc: z.string(),
  rowVersion: z.string().default(""),
})
export type EmployeeEmploymentHistory = z.infer<typeof employeeEmploymentHistorySchema>

export const directoryItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  rowVersion: z.string().default(""),
})
export type DirectoryItem = z.infer<typeof directoryItemSchema>

export type EmployeeDirectoryQuery = {
  page: number
  pageSize: number
  search?: string
  departmentId?: string
  positionId?: string
  employmentTypeId?: string
  employmentStatusId?: string
  includeArchived?: boolean
  archivedOnly?: boolean
}

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/

function isValidDateOnly(value: string): boolean {
  if (!dateOnlyPattern.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
}

const requiredDate = (message: string) => z.string().trim()
  .refine(value => value.length > 0, message)
  .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid date.")

const optionalDate = z.string().trim()
  .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid date.")

export const employeeFormSchema = z.object({
  employeeNumber: z.string().trim()
    .min(1, "Enter an employee number.")
    .max(50, "Use 50 characters or fewer."),
  firstName: z.string().trim()
    .min(1, "Enter a first name.")
    .max(100, "Use 100 characters or fewer."),
  middleName: z.string().trim().max(100, "Use 100 characters or fewer."),
  lastName: z.string().trim()
    .min(1, "Enter a last name.")
    .max(100, "Use 100 characters or fewer."),
  nameSuffix: z.string().trim().max(20, "Use 20 characters or fewer."),
  preferredName: z.string().trim().max(100, "Use 100 characters or fewer."),
  dateOfBirth: optionalDate,
  sexCode: z.string().trim().max(30, "Use 30 characters or fewer."),
  civilStatusCode: z.string().trim().max(30, "Use 30 characters or fewer."),
  nationalityCode: z.string().trim().max(3, "Use 3 characters or fewer."),
  workEmail: z.string().trim()
    .refine(value => value.length <= 254, "Use 254 characters or fewer.")
    .refine(value => value.length === 0 || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "Enter a valid work email address."),
  workPhone: z.string().trim().max(30, "Use 30 characters or fewer."),
  workPhoneExtension: z.string().trim().max(10, "Use 10 characters or fewer."),
  profilePhoto: z.string().trim().max(500, "Use 500 characters or fewer."),
  biometricsId: z.string().trim().max(50, "Use 50 characters or fewer."),
  departmentId: z.string().trim().min(1, "Select a department."),
  positionId: z.string().trim().min(1, "Select a position."),
  reportsToEmployeeId: z.string().trim(),
  workLocationId: z.string().trim(),
  employmentTypeId: z.string().trim().min(1, "Select an employment type."),
  employmentStatusId: z.string().trim().min(1, "Select an employment status."),
  originalHireDate: requiredDate("Enter the original hire date."),
  currentEmploymentStartDate: requiredDate("Enter the current employment start date."),
  regularizationDate: optionalDate,
  separationDate: optionalDate,
  separationReasonId: z.string().trim(),
}).superRefine((value, context) => {
  const originalHireDateValid = isValidDateOnly(value.originalHireDate)
  const currentStartValid = isValidDateOnly(value.currentEmploymentStartDate)
  if (originalHireDateValid && currentStartValid &&
      value.currentEmploymentStartDate < value.originalHireDate) {
    context.addIssue({
      code: "custom",
      path: ["currentEmploymentStartDate"],
      message: "Current employment start date cannot be earlier than the original hire date.",
    })
  }
  if (currentStartValid && isValidDateOnly(value.regularizationDate) &&
      value.regularizationDate < value.currentEmploymentStartDate) {
    context.addIssue({
      code: "custom",
      path: ["regularizationDate"],
      message: "Regularization date cannot be earlier than the current employment start date.",
    })
  }
  if (currentStartValid && isValidDateOnly(value.separationDate) &&
      value.separationDate < value.currentEmploymentStartDate) {
    context.addIssue({
      code: "custom",
      path: ["separationDate"],
      message: "Separation date cannot be earlier than the current employment start date.",
    })
  }
  if (value.separationReasonId && !value.separationDate) {
    context.addIssue({
      code: "custom",
      path: ["separationDate"],
      message: "A separation reason requires a separation date.",
    })
  }
})
export type EmployeeFormInput = z.infer<typeof employeeFormSchema>

export type EmployeePayload = {
  employeeNumber: string
  firstName: string
  middleName: string | null
  lastName: string
  nameSuffix: string | null
  preferredName: string | null
  dateOfBirth: string | null
  sexCode: string | null
  civilStatusCode: string | null
  nationalityCode: string | null
  workEmail: string | null
  workPhone: string | null
  workPhoneExtension: string | null
  profilePhoto: string | null
  biometricsId: string | null
  departmentId: string
  positionId: string
  reportsToEmployeeId: string | null
  workLocationId: string | null
  employmentTypeId: string
  employmentStatusId: string
  originalHireDate: string
  currentEmploymentStartDate: string
  regularizationDate: string | null
  separationDate: string | null
  separationReasonId: string | null
  rowVersion?: string
}

export function formatEmployeeName(
  employee: Pick<Employee, "firstName" | "middleName" | "lastName" | "nameSuffix">,
): string {
  return [employee.firstName, employee.middleName, employee.lastName, employee.nameSuffix]
    .map(part => part?.trim())
    .filter(Boolean)
    .join(" ")
}

export function toEmployeePayload(values: EmployeeFormInput, rowVersion?: string): EmployeePayload {
  const optionalText = (value: string) => value.trim() || null
  return {
    employeeNumber: values.employeeNumber.trim(),
    firstName: values.firstName.trim(),
    middleName: optionalText(values.middleName),
    lastName: values.lastName.trim(),
    nameSuffix: optionalText(values.nameSuffix),
    preferredName: optionalText(values.preferredName),
    dateOfBirth: optionalText(values.dateOfBirth),
    sexCode: optionalText(values.sexCode),
    civilStatusCode: optionalText(values.civilStatusCode),
    nationalityCode: optionalText(values.nationalityCode),
    workEmail: optionalText(values.workEmail),
    workPhone: optionalText(values.workPhone),
    workPhoneExtension: optionalText(values.workPhoneExtension),
    profilePhoto: optionalText(values.profilePhoto),
    biometricsId: optionalText(values.biometricsId),
    departmentId: values.departmentId.trim(),
    positionId: values.positionId.trim(),
    reportsToEmployeeId: optionalText(values.reportsToEmployeeId),
    workLocationId: optionalText(values.workLocationId),
    employmentTypeId: values.employmentTypeId.trim(),
    employmentStatusId: values.employmentStatusId.trim(),
    originalHireDate: values.originalHireDate.trim(),
    currentEmploymentStartDate: values.currentEmploymentStartDate.trim(),
    regularizationDate: optionalText(values.regularizationDate),
    separationDate: optionalText(values.separationDate),
    separationReasonId: optionalText(values.separationReasonId),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10)
}

const movementReasonField = z.string().trim()
  .min(1, "Enter a reason.")
  .max(500, "Use 500 characters or fewer.")

const movementDateField = z.string().trim()
  .min(1, "Enter an effective date.")
  .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid date.")
  .refine(value => !isValidDateOnly(value) || value <= todayDateOnly(),
    "Effective date cannot be in the future.")

export const employeeAssignmentChangeSchema = z.object({
  departmentId: z.string().trim().min(1, "Select a department."),
  positionId: z.string().trim().min(1, "Select a position."),
  supervisorEmployeeId: z.string().trim(),
  employmentTypeId: z.string().trim().min(1, "Select an employment type."),
  effectiveFrom: movementDateField,
  reason: movementReasonField,
})
export type EmployeeAssignmentChangeInput = z.infer<typeof employeeAssignmentChangeSchema>

export type EmployeeAssignmentPayload = {
  departmentId: string
  positionId: string
  supervisorEmployeeId: string | null
  employmentTypeId: string
  effectiveFrom: string
  reason: string
  rowVersion: string
}

export function toEmployeeAssignmentPayload(
  values: EmployeeAssignmentChangeInput,
  rowVersion: string,
): EmployeeAssignmentPayload {
  return {
    departmentId: values.departmentId.trim(),
    positionId: values.positionId.trim(),
    supervisorEmployeeId: values.supervisorEmployeeId.trim() || null,
    employmentTypeId: values.employmentTypeId.trim(),
    effectiveFrom: values.effectiveFrom.trim(),
    reason: values.reason.trim(),
    rowVersion,
  }
}

export const employeeEmploymentStatusChangeSchema = z.object({
  employmentStatusId: z.string().trim().min(1, "Select an employment status."),
  effectiveDate: movementDateField,
  reason: movementReasonField,
})
export type EmployeeEmploymentStatusChangeInput = z.infer<typeof employeeEmploymentStatusChangeSchema>

export type EmploymentStatusChangePayload = {
  employmentStatusId: string
  effectiveDate: string
  reason: string
  rowVersion: string
}

export function toEmploymentStatusChangePayload(
  values: EmployeeEmploymentStatusChangeInput,
  rowVersion: string,
): EmploymentStatusChangePayload {
  return {
    employmentStatusId: values.employmentStatusId.trim(),
    effectiveDate: values.effectiveDate.trim(),
    reason: values.reason.trim(),
    rowVersion,
  }
}

export const employeeCompletenessSectionSchema = z.object({
  key: z.string(),
  label: z.string(),
  isComplete: z.boolean(),
  completedCount: z.number(),
  requiredCount: z.number(),
  missingItems: z.array(z.string()),
})
export type EmployeeCompletenessSection = z.infer<typeof employeeCompletenessSectionSchema>

export const employeeCompletenessSchema = z.object({
  employeeId: z.string(),
  percentage: z.number(),
  privateAccess: z.boolean(),
  historyAccess: z.boolean().default(false),
  documentsAccess: z.boolean().default(false),
  sections: z.array(employeeCompletenessSectionSchema),
  documentRequirements: z.array(z.object({
    documentTypeId: z.string(),
    documentTypeName: z.string(),
    status: z.string(),
    allowsExemption: z.boolean().default(false),
    dueDate: z.string().nullable(),
    graceEndsOn: z.string().nullable(),
    expirationDate: z.string().nullable(),
    exemptionId: z.string().nullable(),
    exemptionRowVersion: z.string().nullable(),
  })).nullable().default([]),
})
export type EmployeeCompleteness = z.infer<typeof employeeCompletenessSchema>
