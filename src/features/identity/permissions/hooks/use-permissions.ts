import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  createPermission,
  deletePermission,
  getPermissions,
  updatePermission,
  type UpdatePermissionValues,
} from "@/features/identity/permissions/api/permission-api"

export const permissionsQueryKey = ["identity", "permissions"] as const

function useInvalidatePermissions() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: permissionsQueryKey })
}

export function usePermissions() {
  return {
    query: useQuery({
      queryKey: permissionsQueryKey,
      queryFn: ({ signal }) => getPermissions(signal),
      retry: false,
    }),
  }
}

export function useCreatePermission() {
  const invalidate = useInvalidatePermissions()
  return useMutation({
    mutationFn: createPermission,
    onSuccess: invalidate,
  })
}

export function useUpdatePermission() {
  const invalidate = useInvalidatePermissions()
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: UpdatePermissionValues }) => updatePermission(id, values),
    onSuccess: invalidate,
  })
}

export function useDeletePermission() {
  const invalidate = useInvalidatePermissions()
  return useMutation({
    mutationFn: deletePermission,
    onSuccess: invalidate,
  })
}
