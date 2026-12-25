import { z } from "zod"

export const permissionCodePattern = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/

export const permissionSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string().default(""),
  module: z.string().default(""),
  description: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  isSystem: z.boolean().default(false),
  rowVersion: z.string().default(""),
})
export type Permission = z.infer<typeof permissionSchema>

const descriptionSchema = z.string().trim().max(500, "Description must be at most 500 characters.").optional().or(z.literal(""))
const nameSchema = z.string().trim().min(1, "Enter a permission name.").max(128, "Name must be at most 128 characters.")
const moduleSchema = z.string().trim().min(1, "Enter a module.").max(64, "Module must be at most 64 characters.")

export const createPermissionSchema = z.object({
  code: z.string().trim()
    .min(1, "Enter a permission code.")
    .max(64, "Code must be at most 64 characters.")
    .regex(permissionCodePattern, "Use lowercase letters, digits, dots, underscores, or hyphens."),
  name: nameSchema,
  module: moduleSchema,
  description: descriptionSchema,
  isActive: z.boolean(),
})
export type CreatePermissionInput = z.infer<typeof createPermissionSchema>

export const updatePermissionSchema = z.object({
  name: nameSchema,
  module: moduleSchema,
  description: descriptionSchema,
  isActive: z.boolean(),
})
export type UpdatePermissionInput = z.infer<typeof updatePermissionSchema>

export const editPermissionFormSchema = updatePermissionSchema.extend({
  code: z.string(),
})
export type EditPermissionFormInput = z.infer<typeof editPermissionFormSchema>
