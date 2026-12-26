import { apiRequest } from "@/services/api-client"
import {
  departmentPositionSchema,
  type DepartmentPosition,
  type DepartmentPositionPayload,
} from "@/features/organization/positions/schemas/department-position-schema"

function parseDepartmentPosition(response: unknown): DepartmentPosition {
  const result = departmentPositionSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid department assignment data.")
  return result.data
}

export async function getDepartmentPositions(signal?: AbortSignal): Promise<DepartmentPosition[]> {
  const response = await apiRequest<unknown>("/api/organization/department-positions", { signal })
  const result = departmentPositionSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid department assignment data.")
  return result.data
}

export async function getDepartmentPosition(id: string, signal?: AbortSignal): Promise<DepartmentPosition> {
  return parseDepartmentPosition(await apiRequest<unknown>(`/api/organization/department-positions/${id}`, { signal }))
}

export async function createDepartmentPosition(values: DepartmentPositionPayload): Promise<DepartmentPosition> {
  return parseDepartmentPosition(
    await apiRequest<unknown>("/api/organization/department-positions", { method: "POST", body: values }),
  )
}

export async function updateDepartmentPosition(id: string, values: DepartmentPositionPayload): Promise<DepartmentPosition> {
  return parseDepartmentPosition(
    await apiRequest<unknown>(`/api/organization/department-positions/${id}`, { method: "PUT", body: values }),
  )
}

export async function setDepartmentPositionStatus(
  id: string,
  values: { isActive: boolean; rowVersion: string },
): Promise<DepartmentPosition> {
  return parseDepartmentPosition(
    await apiRequest<unknown>(`/api/organization/department-positions/${id}/status`, { method: "PUT", body: values }),
  )
}

export function deleteDepartmentPosition(id: string): Promise<void> {
  return apiRequest<void>(`/api/organization/department-positions/${id}`, { method: "DELETE" })
}
