import { z } from "zod"

// Only keep fields needed by the directory in the query cache.
export const employeeSchema = z.object({
  id: z.string(),
  employeeNumber: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employmentTypeId: z.string().optional(),
  employmentStatusId: z.string().optional(),
  employmentTypeName: z.string().nullable().optional(),
  employmentStatusName: z.string().nullable().optional(),
})
export type Employee = z.infer<typeof employeeSchema>
