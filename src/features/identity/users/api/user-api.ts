import { apiRequest } from "@/services/api-client"
import { userSchema, type User } from "@/features/identity/users/schemas/user-schema"

export async function getUsers(signal?: AbortSignal): Promise<User[]> {
  const response = await apiRequest<unknown>("/api/users", { signal })
  const result = userSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid user data.")
  return result.data
}
