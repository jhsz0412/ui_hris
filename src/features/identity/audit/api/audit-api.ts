import { getPagedResult } from "@/features/identity/directory"
import { auditEntrySchema, type AuditEntry } from "@/features/identity/audit/schemas/audit-schema"
import type { DirectoryPage } from "@/components/directory/DirectoryList"

export function getIdentityAudit(page: number, signal?: AbortSignal, search?: string): Promise<DirectoryPage<AuditEntry>> {
  return getPagedResult("/api/identity/audit", page, signal, auditEntrySchema, "audit entry", search)
}
