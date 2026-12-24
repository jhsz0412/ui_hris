import { z } from "zod"

export const roleSchema = z.object({
  id: z.string(),
  name: z.string(),
  permissionIds: z.array(z.string()),
  description: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  isSystemRole: z.boolean().default(false),
  rowVersion: z.string().default(""),
})
export type Role = z.infer<typeof roleSchema>

export const createRoleSchema = z.object({
  name: z.string().trim().min(1, "Enter a role name.").max(64),
  description: z.string().trim().max(500).optional().or(z.literal("")),
})
export type CreateRoleInput = z.infer<typeof createRoleSchema>

export const editRoleSchema = z.object({
  name: z.string().trim().min(1, "Enter a role name.").max(64),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  isActive: z.boolean(),
})
export type EditRoleInput = z.infer<typeof editRoleSchema>
