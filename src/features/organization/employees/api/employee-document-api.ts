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

function appendUploadFields(
  form: FormData,
  fields: { file: File; expirationDate?: string | null; rowVersion?: string },
) {
  form.append("file", fields.file, fields.file.name)
  if (fields.expirationDate) form.append("expirationDate", fields.expirationDate)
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

export async function uploadEmployeeDocument(
  employeeId: string,
  input: {
    file: File
    documentTypeId: string
    expirationDate?: string | null
    onProgress?: (percent: number) => void
    signal?: AbortSignal
  },
): Promise<EmployeeDocument> {
  const form = new FormData()
  appendUploadFields(form, { file: input.file, expirationDate: input.expirationDate })
  form.append("documentTypeId", input.documentTypeId)
  return parseDocument(await apiUpload<unknown>(documentsPath(employeeId), form, {
    onProgress: input.onProgress,
    signal: input.signal,
  }))
}

export async function replaceEmployeeDocument(
  employeeId: string,
  documentId: string,
  input: {
    file: File
    expirationDate?: string | null
    rowVersion: string
    onProgress?: (percent: number) => void
    signal?: AbortSignal
  },
): Promise<EmployeeDocument> {
  const form = new FormData()
  appendUploadFields(form, {
    file: input.file,
    expirationDate: input.expirationDate,
    rowVersion: input.rowVersion,
  })
  return parseDocument(await apiUpload<unknown>(`${documentsPath(employeeId)}/${documentId}/replace`, form, {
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

export async function deleteEmployeeDocument(
  employeeId: string,
  documentId: string,
  rowVersion: string,
): Promise<void> {
  await apiRequest<void>(`${documentsPath(employeeId)}/${documentId}`, {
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
