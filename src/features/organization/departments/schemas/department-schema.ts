import { z } from "zod"

// Only keep fields needed by the directory in the query cache.
export const departmentSchema = z.object({ id: z.string(), name: z.string() })
export type Department = z.infer<typeof departmentSchema>
