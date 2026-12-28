import { z } from "zod"

const auditFields = {
  createdAtUtc: z.string(),
  updatedAtUtc: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
}

export const employeeDocumentVersionSchema = z.object({
  id: z.string(),
  versionNumber: z.number(),
  originalFileName: z.string(),
  contentType: z.string(),
  fileSize: z.number(),
  uploadedByUserId: z.string(),
  uploadedAtUtc: z.string(),
  createdAtUtc: z.string(),
})
export type EmployeeDocumentVersion = z.infer<typeof employeeDocumentVersionSchema>

export const employeeDocumentVerificationHistorySchema = z.object({
  status: z.enum(["Pending", "Verified", "Rejected", "NeedsCorrection"]),
  action: z.enum(["Submitted", "Verified", "Rejected", "CorrectionRequested", "Resubmitted"]),
  reason: z.string().nullable().optional(),
  actorUserId: z.string(),
  occurredAtUtc: z.string(),
})

export const employeeDocumentSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  documentTypeId: z.string(),
  documentTypeCode: z.string(),
  documentTypeName: z.string(),
  originalFileName: z.string(),
  contentType: z.string(),
  fileSize: z.number(),
  uploadedByUserId: z.string(),
  uploadedAtUtc: z.string(),
  issueDate: z.string().nullable().optional(),
  issuingAuthority: z.string().nullable().optional(),
  expirationDate: z.string().nullable().optional(),
  remarks: z.string().nullable().optional(),
  verificationStatus: z.enum(["Pending", "Verified", "Rejected", "NeedsCorrection"]).default("Verified"),
  verificationHistory: z.array(employeeDocumentVerificationHistorySchema).default([]),
  status: z.string(),
  isExpired: z.boolean().default(false),
  isExpiringSoon: z.boolean().default(false),
  versionCount: z.number().default(0),
  currentVersionId: z.string(),
  versions: z.array(employeeDocumentVersionSchema).default([]),
  ...auditFields,
})
export type EmployeeDocument = z.infer<typeof employeeDocumentSchema>

export const employeeDocumentTypeSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  category: z.string().default("OTHER"),
  isRequired: z.boolean().default(false),
  allowsEmployeeSelfService: z.boolean().default(false),
  requiredDepartmentId: z.string().nullable().optional(),
  requiredPositionId: z.string().nullable().optional(),
  requiredEmploymentTypeId: z.string().nullable().optional(),
  requiredEmploymentStatusId: z.string().nullable().optional(),
  dueWithinDays: z.number().nullable().optional(),
  gracePeriodDays: z.number().default(0),
  allowsExemption: z.boolean().default(false),
  requiresExpiration: z.boolean().default(false),
  expirationReminderDays: z.number().default(30),
  validityPeriodDays: z.number().nullable().optional(),
  maxFileSizeBytes: z.number().nullable().optional(),
  allowedExtensions: z.string().default(".pdf,.jpg,.jpeg,.png,.docx"),
  isActive: z.boolean().default(false),
  sortOrder: z.number().default(0),
  documentCount: z.number().default(0),
  ...auditFields,
})
export type EmployeeDocumentType = z.infer<typeof employeeDocumentTypeSchema>

export type DocumentTypePayload = {
  code: string
  name: string
  description: string | null
  category: string
  isRequired: boolean
  allowsEmployeeSelfService: boolean
  requiredDepartmentId: string | null
  requiredPositionId: string | null
  requiredEmploymentTypeId: string | null
  requiredEmploymentStatusId: string | null
  dueWithinDays: number | null
  gracePeriodDays: number
  allowsExemption: boolean
  requiresExpiration: boolean
  expirationReminderDays: number
  validityPeriodDays: number | null
  maxFileSizeBytes: number | null
  allowedExtensions: string
  isActive: boolean
  sortOrder: number
  rowVersion?: string
}

export type DocumentMetadataPayload = {
  documentTypeId: string
  issueDate: string | null
  issuingAuthority: string | null
  expirationDate: string | null
  remarks: string | null
  rowVersion: string
}

export const DOCUMENT_ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".docx"] as const
export const DOCUMENT_MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024
export const DOCUMENT_FILE_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document"

export function documentFileExtension(name: string): string {
  const index = name.lastIndexOf(".")
  return index >= 0 ? name.slice(index).toLowerCase() : ""
}

export function validateDocumentFile(
  file: File | null | undefined,
  policy?: Pick<EmployeeDocumentType, "allowedExtensions" | "maxFileSizeBytes">,
): string | null {
  if (!file) return "Select a file to upload."
  if (file.size <= 0) return "The selected file is empty."
  const maxFileSizeBytes = Math.min(DOCUMENT_MAX_FILE_SIZE_BYTES,
    policy?.maxFileSizeBytes ?? DOCUMENT_MAX_FILE_SIZE_BYTES)
  if (file.size > maxFileSizeBytes)
    return `File size must be at most ${Math.max(0.01, maxFileSizeBytes / (1024 * 1024))
      .toFixed(2).replace(/\.?0+$/, "")} MB.`
  if (file.name.length > 255) return "The file name must be at most 255 characters."
  const extension = documentFileExtension(file.name)
  const allowedExtensions = policy?.allowedExtensions.split(",").map(value => value.trim().toLowerCase())
    ?? [...DOCUMENT_ALLOWED_EXTENSIONS]
  if (!allowedExtensions.includes(extension)) {
    return policy
      ? "The selected file extension is not allowed for this document type."
      : "Only PDF, JPEG, PNG and DOCX files are allowed. Check the file extension."
  }
  return null
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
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

export const documentTypeFormSchema = z.object({
  code: z.string().trim()
    .min(1, "Enter a document type code.")
    .max(30, "Use 30 characters or fewer.")
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "Use letters, digits, hyphens, underscores or dots, starting with a letter or digit."),
  name: z.string().trim().min(1, "Enter a document type name.").max(100, "Use 100 characters or fewer."),
  description: z.string().trim().max(500, "Use 500 characters or fewer."),
  category: z.enum([
    "PERSONAL", "GOVERNMENT", "EDUCATIONAL", "PRE-EMPLOYMENT", "EMPLOYMENT",
    "PERSONNEL-ACTIONS", "EMPLOYEE-RELATIONS", "TRAINING", "MEDICAL", "SEPARATION", "OTHER",
  ]),
  isRequired: z.boolean(),
  allowsEmployeeSelfService: z.boolean().default(false),
  requiredDepartmentId: z.string(),
  requiredPositionId: z.string(),
  requiredEmploymentTypeId: z.string(),
  requiredEmploymentStatusId: z.string(),
  dueWithinDays: z.string().trim().refine(
    value => value === "" || (/^\d+$/.test(value) && Number(value) <= 36500),
    "Enter a whole-number requirement period from 0 to 36500 days.",
  ),
  gracePeriodDays: z.string().trim().refine(
    value => /^\d+$/.test(value) && Number(value) <= 36500,
    "Enter a whole-number grace period from 0 to 36500 days.",
  ),
  allowsExemption: z.boolean(),
  requiresExpiration: z.boolean(),
  expirationReminderDays: z.string().trim().refine(
    value => /^\d+$/.test(value) && Number(value) <= 3650,
    "Enter a whole-number reminder period from 0 to 3650 days.",
  ),
  validityPeriodDays: z.string().trim().refine(
    value => value === "" || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 36500),
    "Enter a whole-number validity period from 1 to 36500 days.",
  ),
  maxFileSizeMb: z.string().trim().refine(
    value => value === "" || (/^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number(value) <= 100),
    "Enter a file size limit greater than 0 and at most 100 MB.",
  ),
  allowedExtensions: z.string().trim().min(1, "Allow at least one file extension.").max(100)
    .refine(value => {
      const extensions = value.split(",").map(extension => extension.trim().toLowerCase())
      return extensions.every(extension =>
        DOCUMENT_ALLOWED_EXTENSIONS.includes(extension as (typeof DOCUMENT_ALLOWED_EXTENSIONS)[number])) &&
        new Set(extensions).size === extensions.length
    }, "Use unique supported extensions: .pdf, .jpg, .jpeg, .png, .docx."),
  isActive: z.boolean(),
  sortOrder: z.string().trim()
    .refine(value => /^\d+$/.test(value) && Number(value) <= 100000, "Enter a whole number from 0 to 100000."),
}).superRefine((values, context) => {
  if (!values.requiresExpiration && values.validityPeriodDays) {
    context.addIssue({
      code: "custom",
      path: ["validityPeriodDays"],
      message: "A validity period requires expiration tracking.",
    })
  }
})
export type DocumentTypeFormInput = z.infer<typeof documentTypeFormSchema>

export function toDocumentTypePayload(values: DocumentTypeFormInput, rowVersion?: string): DocumentTypePayload {
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    description: values.description.trim() || null,
    category: values.category,
    isRequired: values.isRequired,
    allowsEmployeeSelfService: values.allowsEmployeeSelfService,
    requiredDepartmentId: values.requiredDepartmentId || null,
    requiredPositionId: values.requiredPositionId || null,
    requiredEmploymentTypeId: values.requiredEmploymentTypeId || null,
    requiredEmploymentStatusId: values.requiredEmploymentStatusId || null,
    dueWithinDays: values.dueWithinDays ? Number(values.dueWithinDays) : null,
    gracePeriodDays: Number(values.gracePeriodDays),
    allowsExemption: values.allowsExemption,
    requiresExpiration: values.requiresExpiration,
    expirationReminderDays: Number(values.expirationReminderDays),
    validityPeriodDays: values.validityPeriodDays ? Number(values.validityPeriodDays) : null,
    maxFileSizeBytes: values.maxFileSizeMb ? Math.round(Number(values.maxFileSizeMb) * 1024 * 1024) : null,
    allowedExtensions: values.allowedExtensions.split(",").map(extension => extension.trim().toLowerCase()).join(","),
    isActive: values.isActive,
    sortOrder: Number(values.sortOrder.trim()),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export const documentMetadataFormSchema = z.object({
  documentTypeId: z.string().trim().min(1, "Select a document type."),
  issueDate: z.string().trim()
    .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid issue date."),
  issuingAuthority: z.string().trim().max(200, "Use 200 characters or fewer."),
  expirationDate: z.string().trim()
    .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid expiration date."),
  remarks: z.string().trim().max(1000, "Use 1000 characters or fewer."),
})
export type DocumentMetadataFormInput = z.infer<typeof documentMetadataFormSchema>

export function toDocumentMetadataPayload(
  values: DocumentMetadataFormInput,
  rowVersion: string,
): DocumentMetadataPayload {
  return {
    documentTypeId: values.documentTypeId.trim(),
    issueDate: values.issueDate.trim() || null,
    issuingAuthority: values.issuingAuthority.trim() || null,
    expirationDate: values.expirationDate.trim() || null,
    remarks: values.remarks.trim() || null,
    rowVersion,
  }
}
