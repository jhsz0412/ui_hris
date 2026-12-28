import { apiRequest } from "@/services/api-client"
import {
  directoryItemSchema,
  employeeAssignmentSchema,
  employeeCompletenessSchema,
  employeeEmploymentHistorySchema,
  employeePageSchema,
  employeeSchema,
  type DirectoryItem,
  type Employee,
  type EmployeeAssignment,
  type EmployeeAssignmentPayload,
  type EmployeeCompleteness,
  type EmployeeDirectoryQuery,
  type EmployeeEmploymentHistory,
  type EmployeePage,
  type EmployeePayload,
  type EmploymentStatusChangePayload,
} from "@/features/organization/employees/schemas/employee-schema"

function parseEmployee(response: unknown): Employee {
  const result = employeeSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employee data.")
  return result.data
}

export async function getEmployees(signal?: AbortSignal): Promise<Employee[]> {
  const response = await apiRequest<unknown>("/api/organization/employees", { signal })
  const result = employeeSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employee data.")
  return result.data
}

export async function getEmployeeDirectory(
  query: EmployeeDirectoryQuery,
  signal?: AbortSignal,
): Promise<EmployeePage> {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  })
  const search = query.search?.trim()
  if (search) params.set("search", search)
  if (query.departmentId) params.set("departmentId", query.departmentId)
  if (query.positionId) params.set("positionId", query.positionId)
  if (query.employmentTypeId) params.set("employmentTypeId", query.employmentTypeId)
  if (query.employmentStatusId) params.set("employmentStatusId", query.employmentStatusId)
  if (query.includeArchived) params.set("includeArchived", "true")
  if (query.archivedOnly) params.set("archivedOnly", "true")
  const response = await apiRequest<unknown>(
    `/api/organization/employees/directory?${params.toString()}`,
    { signal },
  )
  const result = employeePageSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employee data.")
  return result.data
}

export async function getEmployee(id: string, signal?: AbortSignal): Promise<Employee> {
  return parseEmployee(await apiRequest<unknown>(`/api/organization/employees/${id}`, { signal }))
}

export async function getEmployeeCompleteness(
  id: string,
  signal?: AbortSignal,
): Promise<EmployeeCompleteness> {
  const response = await apiRequest<unknown>(`/api/organization/employees/${id}/completeness`, { signal })
  const result = employeeCompletenessSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid completeness data.")
  return result.data
}

export async function getMyEmployeeCompleteness(signal?: AbortSignal): Promise<EmployeeCompleteness> {
  const response = await apiRequest<unknown>("/api/organization/me/completeness", { signal })
  const result = employeeCompletenessSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid completeness data.")
  return result.data
}

export async function createEmployee(values: EmployeePayload): Promise<Employee> {
  return parseEmployee(await apiRequest<unknown>("/api/organization/employees", {
    method: "POST",
    body: values,
  }))
}

export async function updateEmployee(id: string, values: EmployeePayload): Promise<Employee> {
  return parseEmployee(await apiRequest<unknown>(`/api/organization/employees/${id}`, {
    method: "PUT",
    body: values,
  }))
}

export async function archiveEmployee(id: string, rowVersion: string): Promise<Employee> {
  return parseEmployee(await apiRequest<unknown>(`/api/organization/employees/${id}/archive`, {
    method: "POST",
    body: { rowVersion },
  }))
}

export async function getEmployeeAssignments(
  id: string,
  signal?: AbortSignal,
): Promise<EmployeeAssignment[]> {
  const response = await apiRequest<unknown>(
    `/api/organization/employees/${id}/assignments`,
    { signal },
  )
  const result = employeeAssignmentSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employee assignment data.")
  return result.data
}

export async function getEmployeeEmploymentHistory(
  id: string,
  signal?: AbortSignal,
): Promise<EmployeeEmploymentHistory[]> {
  const response = await apiRequest<unknown>(
    `/api/organization/employees/${id}/employment-history`,
    { signal },
  )
  const result = employeeEmploymentHistorySchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employment history data.")
  return result.data
}

export async function changeEmployeeAssignment(
  id: string,
  values: EmployeeAssignmentPayload,
): Promise<Employee> {
  return parseEmployee(await apiRequest<unknown>(
    `/api/organization/employees/${id}/assignments`,
    { method: "POST", body: values },
  ))
}

export async function changeEmployeeEmploymentStatus(
  id: string,
  values: EmploymentStatusChangePayload,
): Promise<Employee> {
  return parseEmployee(await apiRequest<unknown>(
    `/api/organization/employees/${id}/employment-history`,
    { method: "POST", body: values },
  ))
}

export async function getWorkLocations(signal?: AbortSignal): Promise<DirectoryItem[]> {
  const response = await apiRequest<unknown>("/api/organization/work-locations", { signal })
  const result = directoryItemSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employee reference data.")
  return result.data
}

export async function getSeparationReasons(signal?: AbortSignal): Promise<DirectoryItem[]> {
  const response = await apiRequest<unknown>("/api/organization/separation-reasons", { signal })
  const result = directoryItemSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employee reference data.")
  return result.data
}
