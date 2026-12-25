import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  deleteAllAudit,
  deleteAuditEntry,
  getAuditRetention,
  purgeAudit,
  updateAuditRetention,
} from "@/features/identity/audit/api/audit-api"
import type { AuditRetentionUnit } from "@/features/identity/audit/schemas/audit-schema"

export const auditQueryKey = ["identity", "audit"] as const
export const auditRetentionQueryKey = [...auditQueryKey, "retention"] as const

function useInvalidateAudit() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: auditQueryKey })
    void queryClient.invalidateQueries({ queryKey: auditRetentionQueryKey })
  }
}

export function useAuditRetention(enabled = true) {
  return useQuery({
    queryKey: auditRetentionQueryKey,
    queryFn: ({ signal }) => getAuditRetention(signal),
    enabled,
    retry: false,
  })
}

export function useUpdateAuditRetention() {
  const invalidate = useInvalidateAudit()
  return useMutation({
    mutationFn: (values: { isEnabled: boolean; value: number; unit: AuditRetentionUnit; rowVersion?: string }) =>
      updateAuditRetention(values),
    onSuccess: invalidate,
  })
}

export function useDeleteAuditEntry() {
  const invalidate = useInvalidateAudit()
  return useMutation({
    mutationFn: deleteAuditEntry,
    onSuccess: invalidate,
  })
}

export function usePurgeAudit() {
  const invalidate = useInvalidateAudit()
  return useMutation({
    mutationFn: (values: { value: number; unit: AuditRetentionUnit }) => purgeAudit(values),
    onSuccess: invalidate,
  })
}

export function useDeleteAllAudit() {
  const invalidate = useInvalidateAudit()
  return useMutation({
    mutationFn: deleteAllAudit,
    onSuccess: invalidate,
  })
}
