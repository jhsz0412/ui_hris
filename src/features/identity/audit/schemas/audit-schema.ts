import { z } from "zod"

export const auditEntrySchema = z.object({
  id: z.string(),
  occurredAtUtc: z.string(),
  eventType: z.string(),
  outcome: z.string(),
  actorUserId: z.string().nullable().optional(),
  actorServiceAccountId: z.string().nullable().optional(),
  targetUserId: z.string().nullable().optional(),
  sessionId: z.string().nullable().optional(),
  correlationId: z.string().nullable().optional(),
  reasonCode: z.string().nullable().optional(),
  metadata: z.string().nullable().optional(),
})
export type AuditEntry = z.infer<typeof auditEntrySchema>
