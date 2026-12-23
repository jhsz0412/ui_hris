import { apiRequest } from "@/services/api-client"
import { departmentSchema, type Department } from "@/features/organization/departments/schemas/department-schema"

export async function getDepartments(signal?: AbortSignal): Promise<Department[]> {
  const response = await apiRequest<unknown>("/api/organization/departments", { signal })
  const result = departmentSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid department data.")
  return result.data
}
