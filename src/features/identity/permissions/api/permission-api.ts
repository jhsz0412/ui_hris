import { apiRequest } from "@/services/api-client"
import { permissionSchema, type Permission } from "@/features/identity/permissions/schemas/permission-schema"

export async function getPermissions(signal?: AbortSignal): Promise<Permission[]> {
  const response = await apiRequest<unknown>("/api/permissions", { signal })
  const result = permissionSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid permission data.")
  return result.data
}
