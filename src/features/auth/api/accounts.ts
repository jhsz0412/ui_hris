import { z } from "zod"
import { apiRequest } from "@/services/api-client"
import { authenticate, logout } from "@/features/auth/api/session"
import { getPagedResult } from "@/features/identity/directory"

export type Profile = {
  id: string
  username: string
  roles: string[]
  permissions: string[]
  mustChangePassword: boolean
  departmentId: string | null
  employeeId: string | null
  defaultCompanyId?: string | null
}

export const sessionInfoSchema = z.object({
  id: z.string(),
  authenticatedAtUtc: z.string(),
  lastActivityAtUtc: z.string(),
  absoluteExpiresAtUtc: z.string(),
  authenticationMethod: z.string(),
  mfaSatisfiedAtUtc: z.string().nullable().optional(),
  deviceLabel: z.string().nullable().optional(),
  revokedAtUtc: z.string().nullable().optional(),
})
export type SessionInfo = z.infer<typeof sessionInfoSchema>

export const accounts = {
  login: (values: { username: string; password: string; deviceLabel?: string }) => authenticate("/api/users/login", values),
  verifyMfa: (values: { challengeToken: string; code: string }) => authenticate("/api/mfa/verify", values),
  startEnrollment: (challengeToken?: string) =>
    apiRequest<{ secret: string; authenticatorUri: string }>("/api/mfa/enroll/start",
      { method: "POST", body: { challengeToken }, anonymous: !!challengeToken }),
  confirmEnrollment: (values: { challengeToken?: string; code: string }) =>
    apiRequest<{ recoveryCodes: string[] }>("/api/mfa/enroll/confirm",
      { method: "POST", body: values, anonymous: !!values.challengeToken }),
  regenerateRecoveryCodes: () =>
    apiRequest<{ recoveryCodes: string[] }>("/api/mfa/recovery-codes/regenerate", { method: "POST", body: {} }),
  removeMfa: () => apiRequest<void>("/api/mfa/remove", { method: "POST", body: {} }),
  forgotPassword: (email: string) =>
    apiRequest<void>("/api/users/forgot-password", { method: "POST", body: { email }, anonymous: true }),
  verifyEmail: (token: string) =>
    apiRequest<void>("/api/users/verify-email", { method: "POST", body: { token }, anonymous: true }),
  resendVerification: () =>
    apiRequest<void>("/api/users/resend-verification", { method: "POST", body: {} }),
  setPassword: (action: "reset-password" | "accept-invitation", token: string, newPassword: string) =>
    apiRequest<void>("/api/users/" + action, { method: "POST", body: { token, newPassword }, anonymous: true }),
  current: () => apiRequest<Profile>("/api/users/me"),
  logout,
  logoutAll: () => apiRequest<void>("/api/users/logout-all", { method: "POST", body: {} }),
  changePassword: (values: { currentPassword: string; newPassword: string }) =>
    apiRequest<void>("/api/users/change-password", { method: "POST", body: values }),
  getSessions: (page: number, signal?: AbortSignal) =>
    getPagedResult("/api/users/sessions", page, signal, sessionInfoSchema, "session"),
  revokeSession: (sessionId: string) =>
    apiRequest<void>(`/api/users/sessions/${sessionId}`, { method: "DELETE" }),
  startSso: (provider: string) =>
    apiRequest<{ url: string }>(`/api/sso/${encodeURIComponent(provider)}/start`, { method: "POST", body: {}, anonymous: true }),
  completeSso: () => authenticate("/api/sso/complete"),
  startSsoLink: (provider: string) =>
    apiRequest<{ url: string }>(`/api/sso/${encodeURIComponent(provider)}/link/start`, { method: "POST", body: {} }),
  completeSsoLink: () =>
    apiRequest<void>("/api/sso/link/complete", { method: "POST", body: {} }),
}
