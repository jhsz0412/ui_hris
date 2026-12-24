import { getArrayResult } from "@/features/identity/directory"
import { permissionSchema, type Permission } from "@/features/identity/permissions/schemas/permission-schema"

export function getPermissions(signal?: AbortSignal): Promise<Permission[]> {
  return getArrayResult("/api/permissions", signal, permissionSchema, "permission")
}
