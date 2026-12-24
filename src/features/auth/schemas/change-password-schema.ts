import { z } from "zod"

export const newPasswordSchema = z.object({
  newPassword: z.string().min(12, "Use at least 12 characters.").max(128, "Use at most 128 characters."),
  confirm: z.string(),
}).refine(data => data.newPassword === data.confirm, { path: ["confirm"], message: "Passwords do not match." })

export const changePasswordSchema = newPasswordSchema.safeExtend({
  currentPassword: z.string().min(1, "Enter your current password."),
})
