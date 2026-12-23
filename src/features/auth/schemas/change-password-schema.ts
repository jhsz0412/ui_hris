import { z } from "zod"

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword: z.string().min(12, "Use at least 12 characters.").max(256),
  confirm: z.string(),
}).refine(data => data.newPassword === data.confirm, { path: ["confirm"], message: "Passwords do not match." })
