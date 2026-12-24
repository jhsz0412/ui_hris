import { z } from "zod"

export const serviceScopeTypeSchema = z.enum(["Department", "Organization"])
export type ServiceScopeType = z.infer<typeof serviceScopeTypeSchema>

export const servicePermissionGrantSchema = z.object({
  permissionId: z.string(),
  scopeType: serviceScopeTypeSchema,
  departmentId: z.string().nullable().optional(),
})
export type ServicePermissionGrant = z.infer<typeof servicePermissionGrantSchema>

export const serviceAccountSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  clientId: z.string(),
  ownerUserId: z.string(),
  isActive: z.boolean(),
  expiresAtUtc: z.string().nullable().optional(),
  createdAtUtc: z.string(),
  createdByUserId: z.string().nullable().optional(),
  updatedAtUtc: z.string().nullable().optional(),
  updatedByUserId: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
})
export type ServiceAccount = z.infer<typeof serviceAccountSchema>

export const serviceCredentialSchema = z.object({
  id: z.string(),
  createdAtUtc: z.string(),
  expiresAtUtc: z.string(),
  revokedAtUtc: z.string().nullable().optional(),
  lastUsedAtUtc: z.string().nullable().optional(),
})
export type ServiceCredential = z.infer<typeof serviceCredentialSchema>

export const serviceAccountDetailsSchema = z.object({
  account: serviceAccountSchema,
  credentials: z.array(serviceCredentialSchema),
  grants: z.array(servicePermissionGrantSchema),
})
export type ServiceAccountDetails = z.infer<typeof serviceAccountDetailsSchema>

export const issuedServiceCredentialSchema = z.object({
  id: z.string(),
  clientId: z.string(),
  credentialId: z.string(),
  clientSecret: z.string(),
  credentialExpiresAtUtc: z.string(),
  rowVersion: z.string().default(""),
})
export type IssuedServiceCredential = z.infer<typeof issuedServiceCredentialSchema>

export const createServiceAccountSchema = z.object({
  name: z.string().trim().min(1, "Enter a service account name.").max(100),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  ownerUserId: z.string().trim().min(1, "Select or enter an owner user ID."),
})
export type CreateServiceAccountInput = z.infer<typeof createServiceAccountSchema>
