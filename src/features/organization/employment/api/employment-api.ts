import { apiRequest } from "@/services/api-client"
import {
  employmentStatusSchema,
  employmentTypeSchema,
  type EmploymentStatus,
  type EmploymentStatusPayload,
  type EmploymentType,
  type EmploymentTypePayload,
} from "@/features/organization/employment/schemas/employment-schema"

function parseType(response: unknown): EmploymentType {
  const result = employmentTypeSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employment type data.")
  return result.data
}

function parseStatus(response: unknown): EmploymentStatus {
  const result = employmentStatusSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employment status data.")
  return result.data
}

export async function getEmploymentTypes(signal?: AbortSignal): Promise<EmploymentType[]> {
  const response = await apiRequest<unknown>("/api/organization/employment-types", { signal })
  const result = employmentTypeSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employment type data.")
  return result.data
}

export async function getEmploymentType(id: string, signal?: AbortSignal): Promise<EmploymentType> {
  return parseType(await apiRequest<unknown>(`/api/organization/employment-types/${id}`, { signal }))
}

export async function createEmploymentType(values: EmploymentTypePayload): Promise<EmploymentType> {
  return parseType(await apiRequest<unknown>("/api/organization/employment-types", { method: "POST", body: values }))
}

export async function updateEmploymentType(id: string, values: EmploymentTypePayload): Promise<EmploymentType> {
  return parseType(await apiRequest<unknown>(`/api/organization/employment-types/${id}`, { method: "PUT", body: values }))
}

export async function setEmploymentTypeStatus(
  id: string,
  values: { isActive: boolean; rowVersion: string },
): Promise<EmploymentType> {
  return parseType(await apiRequest<unknown>(`/api/organization/employment-types/${id}/status`, {
    method: "PUT", body: values,
  }))
}

export function deleteEmploymentType(id: string): Promise<void> {
  return apiRequest<void>(`/api/organization/employment-types/${id}`, { method: "DELETE" })
}

export async function getEmploymentStatuses(signal?: AbortSignal): Promise<EmploymentStatus[]> {
  const response = await apiRequest<unknown>("/api/organization/employment-statuses", { signal })
  const result = employmentStatusSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employment status data.")
  return result.data
}

export async function getEmploymentStatus(id: string, signal?: AbortSignal): Promise<EmploymentStatus> {
  return parseStatus(await apiRequest<unknown>(`/api/organization/employment-statuses/${id}`, { signal }))
}

export async function createEmploymentStatus(values: EmploymentStatusPayload): Promise<EmploymentStatus> {
  return parseStatus(await apiRequest<unknown>("/api/organization/employment-statuses", { method: "POST", body: values }))
}

export async function updateEmploymentStatus(id: string, values: EmploymentStatusPayload): Promise<EmploymentStatus> {
  return parseStatus(await apiRequest<unknown>(`/api/organization/employment-statuses/${id}`, {
    method: "PUT", body: values,
  }))
}

export async function setEmploymentStatusState(
  id: string,
  values: { isActive: boolean; rowVersion: string },
): Promise<EmploymentStatus> {
  return parseStatus(await apiRequest<unknown>(`/api/organization/employment-statuses/${id}/status`, {
    method: "PUT", body: values,
  }))
}

export function deleteEmploymentStatus(id: string): Promise<void> {
  return apiRequest<void>(`/api/organization/employment-statuses/${id}`, { method: "DELETE" })
}
