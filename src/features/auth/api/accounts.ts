import { apiRequest } from "@/services/api-client"

export type Profile = { id: string; username: string; roles: string[]; permissions: string[]; mustChangePassword: boolean; departmentId: string | null; employeeId: string | null }
type LoginResult = { accessToken: string; expiresUtc: string; user: Profile }

export const accounts = {
  login: (values: { username: string; password: string }) =>
    apiRequest<LoginResult>("/api/users/login", { method: "POST", body: values, anonymous: true }),
  current: () => apiRequest<Profile>("/api/users/me"),
  logout: () => apiRequest<void>("/api/users/logout", { method: "POST" }),
  changePassword: (values: { currentPassword: string; newPassword: string }) =>
    apiRequest<void>("/api/users/change-password", { method: "POST", body: values }),
}
