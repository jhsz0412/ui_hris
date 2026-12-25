import { z } from "zod"

export const departmentSchema = z.object({
  id: z.string(),
  code: z.string().default(""),
  name: z.string(),
  description: z.string().nullable().optional(),
  parentDepartmentId: z.string().nullable().optional(),
  parentDepartmentName: z.string().nullable().optional(),
  departmentHeadEmployeeId: z.string().nullable().optional(),
  departmentHeadName: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  employeeCount: z.number().int().default(0),
  childDepartmentCount: z.number().int().default(0),
  createdAtUtc: z.string().optional(),
  updatedAtUtc: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
})
export type Department = z.infer<typeof departmentSchema>

const codePattern = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export const departmentFormSchema = z.object({
  code: z.string().trim()
    .min(1, "Enter a department code.")
    .max(30, "Use 30 characters or fewer.")
    .regex(codePattern, "Use letters, digits, dots, underscores or hyphens, starting with a letter or digit."),
  name: z.string().trim()
    .min(1, "Enter a department name.")
    .max(100, "Use 100 characters or fewer."),
  description: z.string().trim().max(500, "Use 500 characters or fewer."),
  parentDepartmentId: z.string(),
  departmentHeadEmployeeId: z.string(),
  isActive: z.boolean(),
  sortOrder: z.number().int("Use a whole number.").min(0, "Sort order cannot be negative.").max(100000, "Sort order is too large."),
})
export type DepartmentFormInput = z.infer<typeof departmentFormSchema>

export type DepartmentPayload = {
  code: string
  name: string
  description: string | null
  parentDepartmentId: string | null
  departmentHeadEmployeeId: string | null
  isActive: boolean
  sortOrder: number
  rowVersion?: string
}
