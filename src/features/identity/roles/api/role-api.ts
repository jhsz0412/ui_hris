import { apiRequest } from "@/services/api-client"
import { roleSchema, type Role } from "@/features/identity/roles/schemas/role-schema"

export async function getRoles(signal?: AbortSignal): Promise<Role[]> {
  const response = await apiRequest<unknown>("/api/roles", { signal })
  const result = roleSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid role data.")
  return result.data
}
