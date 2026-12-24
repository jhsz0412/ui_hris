import { z } from "zod"

export const userScopeTypeSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
export type UserScopeType = z.infer<typeof userScopeTypeSchema>

export const userScopeLabels: Record<UserScopeType, string> = {
  1: "Own",
  2: "Team",
  3: "Department",
  4: "Organization",
}

export const scopeRequestSchema = z.object({
  scopeType: userScopeTypeSchema,
  departmentId: z.string().nullable().optional(),
})
export type ScopeGrant = z.infer<typeof scopeRequestSchema>

export const roleGrantSchema = z.object({
  roleId: z.string(),
  scopes: z.array(scopeRequestSchema),
})
export type RoleGrant = z.infer<typeof roleGrantSchema>

export const userSchema = z.object({
  id: z.string(),
  username: z.string(),
  isActive: z.boolean(),
  roleIds: z.array(z.string()).default([]),
  employeeId: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  mustChangePassword: z.boolean().default(false),
  lockoutEndAtUtc: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
  assignments: z.array(roleGrantSchema).default([]),
})
export type User = z.infer<typeof userSchema>

export const createUserSchema = z.object({
  username: z.string().trim().min(1, "Enter a username.").max(100)
    .regex(/^[A-Za-z0-9._@-]+$/, "Use letters, digits, @, dots, underscores, or hyphens."),
  password: z.string().max(128).optional(),
  email: z.string().trim().email("Enter a valid email address.").max(254).optional().or(z.literal("")),
  employeeId: z.string().trim().optional().or(z.literal("")),
  mustChangePassword: z.boolean().default(false),
  invite: z.boolean().default(false),
}).superRefine((value, context) => {
  if (value.invite) {
    if (!value.email?.trim())
      context.addIssue({ code: "custom", path: ["email"], message: "Invitation requires an email address." })
    if (value.password?.length)
      context.addIssue({ code: "custom", path: ["password"], message: "Omit password when sending an invitation." })
  } else if (value.password && value.password.length < 12) {
    context.addIssue({ code: "custom", path: ["password"], message: "Password must be 12 to 128 characters." })
  }
})
export type CreateUserInput = z.infer<typeof createUserSchema>

export const updateUserSchema = z.object({
  employeeId: z.string().trim().optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email address.").max(254).optional().or(z.literal("")),
  mustChangePassword: z.boolean(),
})
export type UpdateUserInput = z.infer<typeof updateUserSchema>
