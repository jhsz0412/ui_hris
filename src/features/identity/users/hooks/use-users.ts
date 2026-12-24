import { useIdentityDirectory } from "@/features/identity/directory"
import { getUsers } from "@/features/identity/users/api/user-api"

export const usersQueryKey = ["identity", "users"] as const

export function useUsers() {
  return useIdentityDirectory(usersQueryKey, getUsers)
}
