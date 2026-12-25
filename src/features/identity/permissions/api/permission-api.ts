import { apiRequest } from "@/services/api-client"
import { getArrayResult } from "@/features/identity/directory"
import {
  permissionSchema,
  type CreatePermissionInput,
  type Permission,
  type UpdatePermissionInput,
} from "@/features/identity/permissions/schemas/permission-schema"

export function getPermissions(signal?: AbortSignal): Promise<Permission[]> {
  return getArrayResult("/api/permissions", signal, permissionSchema, "permission")
}

export async function createPermission(values: CreatePermissionInput): Promise<Permission> {
  const response = await apiRequest<unknown>("/api/permissions", {
    method: "POST",
    body: {
      code: values.code,
      name: values.name,
      module: values.module,
      description: values.description || null,
      isActive: values.isActive,
    },
  })
  return permissionSchema.parse(response)
}

export type UpdatePermissionValues = UpdatePermissionInput & { rowVersion: string }

export async function updatePermission(id: string, values: UpdatePermissionValues): Promise<Permission> {
  const response = await apiRequest<unknown>(`/api/permissions/${id}`, {
    method: "PUT",
    body: {
      name: values.name,
      module: values.module,
      description: values.description || null,
      isActive: values.isActive,
      rowVersion: values.rowVersion,
    },
  })
  return permissionSchema.parse(response)
}

export function deletePermission(id: string): Promise<void> {
  return apiRequest<void>(`/api/permissions/${id}`, { method: "DELETE" })
}
