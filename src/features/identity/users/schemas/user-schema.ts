import { z } from "zod"

// Only keep fields needed by the directory in the query cache.
export const userSchema = z.object({ id: z.string(), username: z.string(), isActive: z.boolean() })
export type User = z.infer<typeof userSchema>
