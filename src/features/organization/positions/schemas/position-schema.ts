import { z } from "zod"

// Only keep fields needed by the directory in the query cache.
export const positionSchema = z.object({ id: z.string(), name: z.string() })
export type Position = z.infer<typeof positionSchema>
