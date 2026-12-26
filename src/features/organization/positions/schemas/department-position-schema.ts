import { z } from "zod"

export const departmentPositionSchema = z.object({
  id: z.string(),
  departmentId: z.string(),
  departmentCode: z.string().default(""),
  departmentName: z.string().default(""),
  positionId: z.string(),
  positionCode: z.string().default(""),
  positionTitle: z.string().default(""),
  authorizedHeadcount: z.number().int().nullable().optional(),
  isActive: z.boolean().default(true),
  activeEmployeeCount: z.number().int().default(0),
  totalEmployeeCount: z.number().int().default(0),
  createdAtUtc: z.string().optional(),
  updatedAtUtc: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
})
export type DepartmentPosition = z.infer<typeof departmentPositionSchema>

export const departmentPositionFormSchema = z.object({
  departmentId: z.string().trim().min(1, "Select a department."),
  positionId: z.string().trim().min(1, "Select a position."),
  authorizedHeadcount: z.string().trim().refine(
    value => value === "" || (/^\d+$/.test(value) && Number(value) <= 100000),
    "Enter a whole number from 0 to 100000, or leave blank.",
  ),
  isActive: z.boolean(),
})
export type DepartmentPositionFormInput = z.infer<typeof departmentPositionFormSchema>

export type DepartmentPositionPayload = {
  departmentId: string
  positionId: string
  authorizedHeadcount: number | null
  isActive: boolean
  rowVersion?: string
}
