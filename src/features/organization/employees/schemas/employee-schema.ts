import { z } from "zod"

// Only keep fields needed by the directory in the query cache.
export const employeeSchema = z.object({ id: z.string(), employeeNumber: z.string(), firstName: z.string(), lastName: z.string() })
export type Employee = z.infer<typeof employeeSchema>
