import { z } from "zod"

export const employmentTypeSchema = z.object({
  id: z.string(),
  code: z.string().default(""),
  name: z.string(),
  description: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  activeEmployeeCount: z.number().int().default(0),
  employeeCount: z.number().int().default(0),
  createdAtUtc: z.string().optional(),
  updatedAtUtc: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
})
export type EmploymentType = z.infer<typeof employmentTypeSchema>

export const employmentStatusSchema = z.object({
  id: z.string(),
  code: z.string().default(""),
  name: z.string(),
  description: z.string().nullable().optional(),
  allowsAccess: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  allowedTransitionIds: z.array(z.string()).default([]),
  employeeCount: z.number().int().default(0),
  createdAtUtc: z.string().optional(),
  updatedAtUtc: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
})
export type EmploymentStatus = z.infer<typeof employmentStatusSchema>

const codePattern = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

const codeField = z.string().trim()
  .min(1, "Enter a code.")
  .max(30, "Use 30 characters or fewer.")
  .regex(codePattern, "Use letters, digits, dots, underscores or hyphens, starting with a letter or digit.")
const nameField = z.string().trim()
  .min(1, "Enter a name.")
  .max(100, "Use 100 characters or fewer.")
const descriptionField = z.string().trim().max(500, "Use 500 characters or fewer.")
const sortOrderField = z.number().int("Use a whole number.")
  .min(0, "Sort order cannot be negative.")
  .max(100000, "Sort order is too large.")

export const employmentTypeFormSchema = z.object({
  code: codeField,
  name: nameField,
  description: descriptionField,
  isActive: z.boolean(),
  sortOrder: sortOrderField,
})
export type EmploymentTypeFormInput = z.infer<typeof employmentTypeFormSchema>

export type EmploymentTypePayload = {
  code: string
  name: string
  description: string | null
  isActive: boolean
  sortOrder: number
  rowVersion?: string
}

export const employmentStatusFormSchema = z.object({
  code: codeField,
  name: nameField,
  description: descriptionField,
  allowsAccess: z.boolean(),
  isActive: z.boolean(),
  sortOrder: sortOrderField,
})
export type EmploymentStatusFormInput = z.infer<typeof employmentStatusFormSchema>

export type EmploymentStatusPayload = {
  code: string
  name: string
  description: string | null
  allowsAccess: boolean
  isActive: boolean
  sortOrder: number
  allowedTransitionIds: string[]
  rowVersion?: string
}
