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

export const auditRetentionUnitSchema = z.union([z.literal(1), z.literal(2), z.literal(3)])
export type AuditRetentionUnit = z.infer<typeof auditRetentionUnitSchema>

export const auditRetentionLabels: Record<AuditRetentionUnit, string> = {
  1: "Days",
  2: "Months",
  3: "Years",
}

export const auditRetentionSchema = z.object({
  isEnabled: z.boolean(),
  value: z.number().int(),
  unit: auditRetentionUnitSchema,
  lastCleanedAtUtc: z.string().nullable().optional(),
  lastDeletedCount: z.number().int().nullable().optional(),
  updatedAtUtc: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
})
export type AuditRetention = z.infer<typeof auditRetentionSchema>

export const auditPurgeResultSchema = z.object({
  deleted: z.number().int(),
  cutoffUtc: z.string().nullable().optional(),
})
export type AuditPurgeResult = z.infer<typeof auditPurgeResultSchema>

export function retentionLimit(unit: AuditRetentionUnit) {
  return unit === 1 ? 3650 : unit === 2 ? 120 : 10
}

export const retentionFormSchema = z.object({
  isEnabled: z.boolean(),
  value: z.number().int("Use a whole number.").min(1, "Enter at least 1."),
  unit: auditRetentionUnitSchema,
}).superRefine((value, context) => {
  const limit = retentionLimit(value.unit)
  if (value.value > limit) {
    const label = auditRetentionLabels[value.unit].toLowerCase()
    context.addIssue({
      code: "custom",
      path: ["value"],
      message: `Use at most ${limit} ${label}.`,
    })
  }
})
export type RetentionFormInput = z.infer<typeof retentionFormSchema>

export const purgeScopeSchema = z.enum(["30-days", "6-months", "1-year", "custom", "all"])
export type PurgeScope = z.infer<typeof purgeScopeSchema>

export const purgeFormSchema = z.object({
  scope: purgeScopeSchema,
  value: z.number().int("Use a whole number.").min(1, "Enter at least 1."),
  unit: auditRetentionUnitSchema,
}).superRefine((form, context) => {
  if (form.scope !== "custom") return
  const limit = retentionLimit(form.unit)
  if (form.value > limit) {
    const label = auditRetentionLabels[form.unit].toLowerCase()
    context.addIssue({
      code: "custom",
      path: ["value"],
      message: `Use at most ${limit} ${label}.`,
    })
  }
})
export type PurgeFormInput = z.infer<typeof purgeFormSchema>
