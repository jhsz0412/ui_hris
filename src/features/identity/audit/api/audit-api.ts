import { apiRequest } from "@/services/api-client"
import { getPagedResult } from "@/features/identity/directory"
import {
  auditEntrySchema,
  auditPurgeResultSchema,
  auditRetentionSchema,
  type AuditEntry,
  type AuditPurgeResult,
  type AuditRetention,
  type AuditRetentionUnit,
} from "@/features/identity/audit/schemas/audit-schema"
import type { DirectoryPage } from "@/components/directory/DirectoryList"

export function getIdentityAudit(page: number, signal?: AbortSignal, search?: string): Promise<DirectoryPage<AuditEntry>> {
  return getPagedResult("/api/identity/audit", page, signal, auditEntrySchema, "audit entry", search)
}

export async function getAuditRetention(signal?: AbortSignal): Promise<AuditRetention> {
  const response = await apiRequest<unknown>("/api/identity/audit/retention", { signal })
  return auditRetentionSchema.parse(response)
}

export async function updateAuditRetention(values: {
  isEnabled: boolean
  value: number
  unit: AuditRetentionUnit
  rowVersion?: string
}): Promise<AuditRetention> {
  const response = await apiRequest<unknown>("/api/identity/audit/retention", {
    method: "PUT",
    body: values,
  })
  return auditRetentionSchema.parse(response)
}

export function deleteAuditEntry(id: string): Promise<void> {
  return apiRequest<void>(`/api/identity/audit/${id}`, { method: "DELETE" })
}

export async function purgeAudit(values: { value: number; unit: AuditRetentionUnit }): Promise<AuditPurgeResult> {
  const response = await apiRequest<unknown>("/api/identity/audit/purge", {
    method: "POST",
    body: values,
  })
  return auditPurgeResultSchema.parse(response)
}

export async function deleteAllAudit(): Promise<AuditPurgeResult> {
  const response = await apiRequest<unknown>("/api/identity/audit", { method: "DELETE" })
  return auditPurgeResultSchema.parse(response)
}
