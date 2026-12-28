import { z } from "zod"
import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"
import {
  employeeDocumentSchema,
  employeeDocumentTypeSchema,
  type DocumentMetadataPayload,
  type DocumentTypePayload,
  type EmployeeDocument,
  type EmployeeDocumentType,
} from "@/features/organization/employees/schemas/employee-document-schema"

const documentListSchema = z.array(employeeDocumentSchema)
const typeListSchema = z.array(employeeDocumentTypeSchema)
const requirementExemptionSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  documentTypeId: z.string(),
  reason: z.string(),
  expiresOn: z.string().nullable(),
  status: z.enum(["Active", "Expired", "Revoked"]),
  createdAtUtc: z.string(),
  rowVersion: z.string(),
})

function invalidDocuments(): never {
  throw new Error("The server returned invalid employee document data.")
}

function parseDocument(response: unknown): EmployeeDocument {
  const result = employeeDocumentSchema.safeParse(response)
  if (!result.success) invalidDocuments()
  return result.data
}

function parseDocuments(response: unknown): EmployeeDocument[] {
  const result = documentListSchema.safeParse(response)
  if (!result.success) invalidDocuments()
  return result.data
}

function parseType(response: unknown): EmployeeDocumentType {
  const result = employeeDocumentTypeSchema.safeParse(response)
  if (!result.success) invalidDocuments()
  return result.data
}

function parseTypes(response: unknown): EmployeeDocumentType[] {
  const result = typeListSchema.safeParse(response)
  if (!result.success) invalidDocuments()
  return result.data
}

function documentsPath(employeeId: string): string {
  return `/api/organization/employees/${employeeId}/documents`
}

const myDocumentsPath = "/api/organization/me/documents"
const recruitmentSourcesPath = (employeeId: string) =>
  `/api/recruitment/employees/${employeeId}/candidate-files`

export type RecruitmentCandidateFile = {
  id: string
  name: string
  purpose: string
  contentType: string
  size: number
  uploadedAtUtc: string
}

function appendUploadFields(
  form: FormData,
  fields: {
    file: File
    issueDate?: string | null
    issuingAuthority?: string | null
    expirationDate?: string | null
    remarks?: string | null
    allowDuplicate?: boolean
    rowVersion?: string
  },
) {
  form.append("file", fields.file, fields.file.name)
  if (fields.issueDate) form.append("issueDate", fields.issueDate)
  if (fields.issuingAuthority) form.append("issuingAuthority", fields.issuingAuthority)
  if (fields.expirationDate) form.append("expirationDate", fields.expirationDate)
  if (fields.remarks) form.append("remarks", fields.remarks)
  if (fields.allowDuplicate) form.append("allowDuplicate", "true")
  if (fields.rowVersion !== undefined) form.append("rowVersion", fields.rowVersion)
}

export async function getDocumentTypes(signal?: AbortSignal): Promise<EmployeeDocumentType[]> {
  return parseTypes(await apiRequest<unknown>("/api/organization/document-types", { signal }))
}

export async function createDocumentType(values: DocumentTypePayload): Promise<EmployeeDocumentType> {
  return parseType(await apiRequest<unknown>("/api/organization/document-types", {
    method: "POST",
    body: values,
  }))
}

export async function updateDocumentType(
  id: string,
  values: DocumentTypePayload,
): Promise<EmployeeDocumentType> {
  return parseType(await apiRequest<unknown>(`/api/organization/document-types/${id}`, {
    method: "PUT",
    body: values,
  }))
}

export async function setDocumentTypeStatus(
  id: string,
  isActive: boolean,
  rowVersion: string,
): Promise<EmployeeDocumentType> {
  return parseType(await apiRequest<unknown>(`/api/organization/document-types/${id}/status`, {
    method: "PUT",
    body: { isActive, rowVersion },
  }))
}

export async function deleteDocumentType(id: string): Promise<void> {
  await apiRequest<void>(`/api/organization/document-types/${id}`, { method: "DELETE" })
}

export async function getEmployeeDocuments(
  employeeId: string,
  signal?: AbortSignal,
): Promise<EmployeeDocument[]> {
  return parseDocuments(await apiRequest<unknown>(documentsPath(employeeId), { signal }))
}

export function getRecruitmentCandidateFiles(employeeId: string, signal?: AbortSignal) {
  return apiRequest<RecruitmentCandidateFile[]>(recruitmentSourcesPath(employeeId), { signal })
}

export function downloadRecruitmentCandidateFile(employeeId: string, fileId: string) {
  return apiBlobRequest(`${recruitmentSourcesPath(employeeId)}/${fileId}/content`)
}

export async function getMyEmployeeDocuments(signal?: AbortSignal): Promise<EmployeeDocument[]> {
  return parseDocuments(await apiRequest<unknown>(myDocumentsPath, { signal }))
}

export async function getMyEmployeeDocumentTypes(signal?: AbortSignal): Promise<EmployeeDocumentType[]> {
  return parseTypes(await apiRequest<unknown>("/api/organization/me/document-types", { signal }))
}

export async function uploadEmployeeDocument(
  employeeId: string,
  input: {
    file: File
    documentTypeId: string
    issueDate?: string | null
    issuingAuthority?: string | null
    expirationDate?: string | null
    remarks?: string | null
    allowDuplicate?: boolean
    onProgress?: (percent: number) => void
    signal?: AbortSignal
  },
): Promise<EmployeeDocument> {
  const form = new FormData()
  appendUploadFields(form, {
    file: input.file,
    issueDate: input.issueDate,
    issuingAuthority: input.issuingAuthority,
    expirationDate: input.expirationDate,
    remarks: input.remarks,
    allowDuplicate: input.allowDuplicate,
  })
  form.append("documentTypeId", input.documentTypeId)
  return parseDocument(await apiUpload<unknown>(documentsPath(employeeId), form, {
    onProgress: input.onProgress,
    signal: input.signal,
  }))
}

export async function uploadMyEmployeeDocument(input: {
  file: File
  documentTypeId: string
  issueDate?: string | null
  issuingAuthority?: string | null
  expirationDate?: string | null
  remarks?: string | null
  allowDuplicate?: boolean
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}): Promise<EmployeeDocument> {
  const form = new FormData()
  appendUploadFields(form, input)
  form.append("documentTypeId", input.documentTypeId)
  return parseDocument(await apiUpload<unknown>(myDocumentsPath, form, {
    onProgress: input.onProgress,
    signal: input.signal,
  }))
}

export async function replaceEmployeeDocument(
  employeeId: string,
  documentId: string,
  input: {
    file: File
    issueDate?: string | null
    issuingAuthority?: string | null
    expirationDate?: string | null
    remarks?: string | null
    allowDuplicate?: boolean
    rowVersion: string
    onProgress?: (percent: number) => void
    signal?: AbortSignal
  },
): Promise<EmployeeDocument> {
  const form = new FormData()
  appendUploadFields(form, {
    file: input.file,
    issueDate: input.issueDate,
    issuingAuthority: input.issuingAuthority,
    expirationDate: input.expirationDate,
    remarks: input.remarks,
    allowDuplicate: input.allowDuplicate,
    rowVersion: input.rowVersion,
  })
  return parseDocument(await apiUpload<unknown>(`${documentsPath(employeeId)}/${documentId}/replace`, form, {
    onProgress: input.onProgress,
    signal: input.signal,
  }))
}

export async function replaceMyEmployeeDocument(documentId: string, input: {
  file: File
  issueDate?: string | null
  issuingAuthority?: string | null
  expirationDate?: string | null
  remarks?: string | null
  allowDuplicate?: boolean
  rowVersion: string
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}): Promise<EmployeeDocument> {
  const form = new FormData()
  appendUploadFields(form, input)
  return parseDocument(await apiUpload<unknown>(`${myDocumentsPath}/${documentId}/replace`, form, {
    onProgress: input.onProgress,
    signal: input.signal,
  }))
}

export async function updateEmployeeDocument(
  employeeId: string,
  documentId: string,
  values: DocumentMetadataPayload,
): Promise<EmployeeDocument> {
  return parseDocument(await apiRequest<unknown>(`${documentsPath(employeeId)}/${documentId}`, {
    method: "PUT",
    body: values,
  }))
}

export async function setEmployeeDocumentStatus(
  employeeId: string,
  documentId: string,
  status: "Active" | "Archived",
  rowVersion: string,
): Promise<EmployeeDocument> {
  return parseDocument(await apiRequest<unknown>(`${documentsPath(employeeId)}/${documentId}/status`, {
    method: "PUT",
    body: { status, rowVersion },
  }))
}

export async function reviewEmployeeDocument(
  employeeId: string,
  documentId: string,
  decision: "Verified" | "Rejected" | "NeedsCorrection",
  reason: string | null,
  rowVersion: string,
): Promise<EmployeeDocument> {
  return parseDocument(await apiRequest<unknown>(`${documentsPath(employeeId)}/${documentId}/verification`, {
    method: "POST",
    body: { decision, reason, rowVersion },
  }))
}

export async function createEmployeeDocumentRequirementExemption(
  employeeId: string,
  documentTypeId: string,
  reason: string,
  expiresOn: string | null,
) {
  const response = await apiRequest<unknown>(
    `${documentsPath(employeeId)}/requirements/${documentTypeId}/exemption`,
    { method: "PUT", body: { reason, expiresOn } },
  )
  const result = requirementExemptionSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid requirement exemption data.")
  return result.data
}

export async function revokeEmployeeDocumentRequirementExemption(
  employeeId: string,
  exemptionId: string,
  rowVersion: string,
): Promise<void> {
  await apiRequest<void>(`${documentsPath(employeeId)}/requirements/exemptions/${exemptionId}`, {
    method: "DELETE",
    body: { rowVersion },
  })
}

export async function fetchDocumentContent(
  employeeId: string,
  documentId: string,
  versionId: string,
  disposition: "inline" | "attachment",
  signal?: AbortSignal,
): Promise<Blob> {
  return apiBlobRequest(
    `${documentsPath(employeeId)}/${documentId}/versions/${versionId}/content?disposition=${disposition}`,
    signal,
  )
}

export async function fetchMyDocumentContent(
  documentId: string,
  versionId: string,
  disposition: "inline" | "attachment",
  signal?: AbortSignal,
): Promise<Blob> {
  return apiBlobRequest(
    `${myDocumentsPath}/${documentId}/versions/${versionId}/content?disposition=${disposition}`,
    signal,
  )
}
