import { z } from "zod"

// Only keep fields needed by the directory in the query cache.
export const permissionSchema = z.object({ id: z.string(), code: z.string() })
export type Permission = z.infer<typeof permissionSchema>
