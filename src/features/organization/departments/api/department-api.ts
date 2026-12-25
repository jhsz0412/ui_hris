import { apiRequest } from "@/services/api-client"
import {
  departmentSchema,
  type Department,
  type DepartmentPayload,
} from "@/features/organization/departments/schemas/department-schema"

export async function getDepartments(signal?: AbortSignal): Promise<Department[]> {
  const response = await apiRequest<unknown>("/api/organization/departments", { signal })
  const result = departmentSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid department data.")
  return result.data
}

export async function getDepartment(id: string, signal?: AbortSignal): Promise<Department> {
  const response = await apiRequest<unknown>(`/api/organization/departments/${id}`, { signal })
  const result = departmentSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid department data.")
  return result.data
}

export async function createDepartment(values: DepartmentPayload): Promise<Department> {
  const response = await apiRequest<unknown>("/api/organization/departments", { method: "POST", body: values })
  const result = departmentSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid department data.")
  return result.data
}

export async function updateDepartment(id: string, values: DepartmentPayload): Promise<Department> {
  const response = await apiRequest<unknown>(`/api/organization/departments/${id}`, { method: "PUT", body: values })
  const result = departmentSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid department data.")
  return result.data
}

export async function setDepartmentStatus(id: string, values: { isActive: boolean; rowVersion: string }): Promise<Department> {
  const response = await apiRequest<unknown>(`/api/organization/departments/${id}/status`, { method: "PUT", body: values })
  const result = departmentSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid department data.")
  return result.data
}

export function deleteDepartment(id: string): Promise<void> {
  return apiRequest<void>(`/api/organization/departments/${id}`, { method: "DELETE" })
}
