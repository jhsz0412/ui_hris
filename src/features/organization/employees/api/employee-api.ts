import { apiRequest } from "@/services/api-client"
import { employeeSchema, type Employee } from "@/features/organization/employees/schemas/employee-schema"

export async function getEmployees(signal?: AbortSignal): Promise<Employee[]> {
  const response = await apiRequest<unknown>("/api/organization/employees", { signal })
  const result = employeeSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employee data.")
  return result.data
}
