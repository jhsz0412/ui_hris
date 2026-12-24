import { z } from "zod"

export const permissionSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string().default(""),
  module: z.string().default(""),
  description: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
})
export type Permission = z.infer<typeof permissionSchema>
