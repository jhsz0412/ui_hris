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
  expirationDate: z.string().nullable().optional(),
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
  isRequired: z.boolean().default(false),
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
  isRequired: boolean
  isActive: boolean
  sortOrder: number
  rowVersion?: string
}

export type DocumentMetadataPayload = {
  documentTypeId: string
  expirationDate: string | null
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

export function validateDocumentFile(file: File | null | undefined): string | null {
  if (!file) return "Select a file to upload."
  if (file.size <= 0) return "The selected file is empty."
  if (file.size > DOCUMENT_MAX_FILE_SIZE_BYTES) return "File size must be at most 10 MB."
  if (file.name.length > 255) return "The file name must be at most 255 characters."
  const extension = documentFileExtension(file.name)
  if (!DOCUMENT_ALLOWED_EXTENSIONS.includes(extension as (typeof DOCUMENT_ALLOWED_EXTENSIONS)[number])) {
    return "Only PDF, JPEG, PNG and DOCX files are allowed. Check the file extension."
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
  isRequired: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.string().trim()
    .refine(value => /^\d+$/.test(value) && Number(value) <= 100000, "Enter a whole number from 0 to 100000."),
})
export type DocumentTypeFormInput = z.infer<typeof documentTypeFormSchema>

export function toDocumentTypePayload(values: DocumentTypeFormInput, rowVersion?: string): DocumentTypePayload {
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    description: values.description.trim() || null,
    isRequired: values.isRequired,
    isActive: values.isActive,
    sortOrder: Number(values.sortOrder.trim()),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export const documentMetadataFormSchema = z.object({
  documentTypeId: z.string().trim().min(1, "Select a document type."),
  expirationDate: z.string().trim()
    .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid expiration date."),
})
export type DocumentMetadataFormInput = z.infer<typeof documentMetadataFormSchema>

export function toDocumentMetadataPayload(
  values: DocumentMetadataFormInput,
  rowVersion: string,
): DocumentMetadataPayload {
  return {
    documentTypeId: values.documentTypeId.trim(),
    expirationDate: values.expirationDate.trim() || null,
    rowVersion,
  }
}
