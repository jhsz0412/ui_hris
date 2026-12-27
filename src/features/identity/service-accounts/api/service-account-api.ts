import { apiRequest } from "@/services/api-client"
import { companyContext } from "@/services/company-context"
import { getPagedResult } from "@/features/identity/directory"
import {
  issuedServiceCredentialSchema,
  serviceAccountDetailsSchema,
  serviceAccountSchema,
  type IssuedServiceCredential,
  type ServiceAccount,
  type ServiceAccountDetails,
  type ServicePermissionGrant,
} from "@/features/identity/service-accounts/schemas/service-account-schema"
import type { DirectoryPage } from "@/components/directory/DirectoryList"

export function getServiceAccounts(page: number, signal?: AbortSignal, search?: string): Promise<DirectoryPage<ServiceAccount>> {
  return getPagedResult("/api/service-accounts", page, signal, serviceAccountSchema, "service account", search)
}

export async function getServiceAccountDetails(id: string, signal?: AbortSignal): Promise<ServiceAccountDetails> {
  const response = await apiRequest<unknown>(`/api/service-accounts/${id}`, { signal })
  return serviceAccountDetailsSchema.parse(response)
}

export async function createServiceAccount(values: {
  name: string
  ownerUserId: string
  description?: string | null
}): Promise<IssuedServiceCredential> {
  const response = await apiRequest<unknown>("/api/service-accounts", {
    method: "POST",
    body: {
      name: values.name,
      ownerUserId: values.ownerUserId,
      description: values.description || null,
    },
  })
  return issuedServiceCredentialSchema.parse(response)
}

export function updateServiceAccount(id: string, values: {
  name: string
  ownerUserId: string
  description: string | null
  expiresAtUtc: string | null
  rowVersion: string
}) {
  return apiRequest<void>(`/api/service-accounts/${id}`, { method: "PUT", body: values })
}

export function setServiceAccountStatus(id: string, values: { isActive: boolean; rowVersion: string }) {
  return apiRequest<void>(`/api/service-accounts/${id}/status`, { method: "PUT", body: values })
}

export async function rotateServiceCredential(id: string, values: {
  rowVersion: string
  overlapMinutes?: number
}): Promise<IssuedServiceCredential> {
  const response = await apiRequest<unknown>(`/api/service-accounts/${id}/credentials/rotate`, {
    method: "POST",
    body: { rowVersion: values.rowVersion, overlapMinutes: values.overlapMinutes ?? 0 },
  })
  return issuedServiceCredentialSchema.parse(response)
}

export function revokeServiceCredential(id: string, credentialId: string, rowVersion: string) {
  return apiRequest<void>(`/api/service-accounts/${id}/credentials/${credentialId}/revoke`, {
    method: "POST",
    body: { rowVersion },
  })
}

export function setServiceAccountPermissions(id: string, grants: ServicePermissionGrant[], rowVersion: string) {
  return apiRequest<void>(`/api/service-accounts/${id}/permissions`, {
    method: "PUT",
    body: { grants: grants.map(grant => ({ ...grant, companyId: companyContext.id })), rowVersion },
  })
}
