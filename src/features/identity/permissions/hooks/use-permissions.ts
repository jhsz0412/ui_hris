import { useQuery } from "@tanstack/react-query"
import { getPermissions } from "@/features/identity/permissions/api/permission-api"

export const permissionsQueryKey = ["identity", "permissions"] as const

export function usePermissions() {
  return {
    query: useQuery({
      queryKey: permissionsQueryKey,
      queryFn: ({ signal }) => getPermissions(signal),
      retry: false,
    }),
  }
}
