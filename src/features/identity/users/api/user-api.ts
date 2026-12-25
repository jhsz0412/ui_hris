import { apiRequest } from "@/services/api-client"
import { getPagedResult } from "@/features/identity/directory"
import { sessionInfoSchema, type SessionInfo } from "@/features/auth/api/accounts"
import { userSchema, type RoleGrant, type User } from "@/features/identity/users/schemas/user-schema"
import type { DirectoryPage } from "@/components/directory/DirectoryList"

export function getUsers(page: number, signal?: AbortSignal, search?: string): Promise<DirectoryPage<User>> {
  return getPagedResult("/api/users", page, signal, userSchema, "user", search)
}

export async function createUser(values: {
  username: string
  password?: string
  employeeId?: string | null
  email?: string | null
  mustChangePassword: boolean
  invite: boolean
}): Promise<User> {
  const response = await apiRequest<unknown>("/api/users", {
    method: "POST",
    body: {
      username: values.username,
      password: values.password || null,
      employeeId: values.employeeId || null,
      email: values.email || null,
      mustChangePassword: values.mustChangePassword,
      invite: values.invite,
    },
  })
  return userSchema.parse(response)
}

export async function updateUser(id: string, values: {
  employeeId: string | null
  email: string | null
  mustChangePassword: boolean
  rowVersion: string
}): Promise<User> {
  const response = await apiRequest<unknown>(`/api/users/${id}`, { method: "PUT", body: values })
  return userSchema.parse(response)
}

export function setUserStatus(id: string, values: { isActive: boolean; reason?: string | null; rowVersion: string }) {
  return apiRequest<void>(`/api/users/${id}/status`, { method: "PUT", body: values })
}

export function unlockUser(id: string, rowVersion: string) {
  return apiRequest<void>(`/api/users/${id}/unlock`, { method: "POST", body: { rowVersion } })
}

export function inviteUser(id: string, rowVersion: string) {
  return apiRequest<void>(`/api/users/${id}/invite`, { method: "POST", body: { rowVersion } })
}

export function setUserRoles(id: string, assignments: RoleGrant[], rowVersion: string) {
  return apiRequest<void>(`/api/users/${id}/roles`, { method: "PUT", body: { assignments, rowVersion } })
}

export function deleteUser(id: string): Promise<void> {
  return apiRequest<void>(`/api/users/${id}`, { method: "DELETE" })
}

export function resetUserMfa(id: string) {
  return apiRequest<void>(`/api/mfa/admin/${id}/reset`, { method: "POST", body: {} })
}

export function getUserSessions(userId: string, page: number, signal?: AbortSignal): Promise<DirectoryPage<SessionInfo>> {
  return getPagedResult(`/api/users/${userId}/sessions`, page, signal, sessionInfoSchema, "session")
}

export function revokeUserSession(userId: string, sessionId: string) {
  return apiRequest<void>(`/api/users/${userId}/sessions/${sessionId}`, { method: "DELETE" })
}

export function provisionUserSso(provider: string, userId: string, values: { issuer: string; subject: string }) {
  return apiRequest<void>(`/api/sso/${encodeURIComponent(provider)}/provision/${userId}`, { method: "POST", body: values })
}
