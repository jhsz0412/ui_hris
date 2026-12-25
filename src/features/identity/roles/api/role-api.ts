import { apiRequest } from "@/services/api-client"
import { getArrayResult } from "@/features/identity/directory"
import { roleSchema, type Role } from "@/features/identity/roles/schemas/role-schema"

export function getRoles(signal?: AbortSignal): Promise<Role[]> {
  return getArrayResult("/api/roles", signal, roleSchema, "role")
}

export async function createRole(values: { name: string; description?: string | null }): Promise<Role> {
  const response = await apiRequest<unknown>("/api/roles", {
    method: "POST",
    body: { name: values.name, description: values.description || null },
  })
  return roleSchema.parse(response)
}

export async function updateRole(id: string, values: {
  name: string
  description: string | null
  isActive: boolean
  rowVersion: string
}): Promise<Role> {
  const response = await apiRequest<unknown>(`/api/roles/${id}`, { method: "PUT", body: values })
  return roleSchema.parse(response)
}

export function setRolePermissions(id: string, ids: string[], rowVersion: string) {
  return apiRequest<void>(`/api/roles/${id}/permissions`, { method: "PUT", body: { ids, rowVersion } })
}

export function deleteRole(id: string): Promise<void> {
  return apiRequest<void>(`/api/roles/${id}`, { method: "DELETE" })
}
