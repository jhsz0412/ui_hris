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

const roleNameSchema = z.string().trim().min(1, "Enter a role name.").max(64, "Role name must be at most 64 characters.")
const roleDescriptionSchema = z.string().trim().max(500, "Description must be at most 500 characters.").optional().or(z.literal(""))

export const createRoleSchema = z.object({
  name: roleNameSchema,
  description: roleDescriptionSchema,
})
export type CreateRoleInput = z.infer<typeof createRoleSchema>

export const editRoleSchema = z.object({
  name: roleNameSchema,
  description: roleDescriptionSchema,
  isActive: z.boolean(),
})
export type EditRoleInput = z.infer<typeof editRoleSchema>

export const roleFormSchema = z.object({
  name: roleNameSchema,
  description: roleDescriptionSchema,
  isActive: z.boolean(),
})
export type RoleFormInput = z.infer<typeof roleFormSchema>
