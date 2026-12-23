import { z } from "zod"

// Only keep fields needed by the directory in the query cache.
export const roleSchema = z.object({ id: z.string(), name: z.string(), permissionIds: z.array(z.string()) })
export type Role = z.infer<typeof roleSchema>
