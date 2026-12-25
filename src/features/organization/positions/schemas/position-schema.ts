import { z } from "zod"

export const positionSchema = z.object({
  id: z.string(),
  code: z.string().default(""),
  title: z.string(),
  description: z.string().nullable().optional(),
  jobLevel: z.string().nullable().optional(),
  jobClassification: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  activeAssignmentCount: z.number().int().default(0),
  departmentAssignmentCount: z.number().int().default(0),
  activeEmployeeCount: z.number().int().default(0),
  employeeCount: z.number().int().default(0),
  createdAtUtc: z.string().optional(),
  updatedAtUtc: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
})
export type Position = z.infer<typeof positionSchema>

const codePattern = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export const positionFormSchema = z.object({
  code: z.string().trim()
    .min(1, "Enter a position code.")
    .max(30, "Use 30 characters or fewer.")
    .regex(codePattern, "Use letters, digits, dots, underscores or hyphens, starting with a letter or digit."),
  title: z.string().trim()
    .min(1, "Enter a position title.")
    .max(100, "Use 100 characters or fewer."),
  description: z.string().trim().max(500, "Use 500 characters or fewer."),
  jobLevel: z.string().trim().max(60, "Use 60 characters or fewer."),
  jobClassification: z.string().trim().max(60, "Use 60 characters or fewer."),
  isActive: z.boolean(),
})
export type PositionFormInput = z.infer<typeof positionFormSchema>

export type PositionPayload = {
  code: string
  title: string
  description: string | null
  jobLevel: string | null
  jobClassification: string | null
  isActive: boolean
  rowVersion?: string
}
