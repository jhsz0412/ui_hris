import { useQuery } from "@tanstack/react-query"
import { getRoles } from "@/features/identity/roles/api/role-api"

export const rolesQueryKey = ["identity", "roles"] as const

export function useRoles() {
  return {
    query: useQuery({
      queryKey: rolesQueryKey,
      queryFn: ({ signal }) => getRoles(signal),
      retry: false,
    }),
  }
}
