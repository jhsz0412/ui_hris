import { useQuery } from "@tanstack/react-query"
import { getUsers } from "@/features/identity/users/api/user-api"

export const usersQueryKey = ["identity", "users"] as const

export function useUsers() {
  return useQuery({
    queryKey: usersQueryKey,
    queryFn: ({ signal }) => getUsers(signal),
    retry: false,
  })
}
