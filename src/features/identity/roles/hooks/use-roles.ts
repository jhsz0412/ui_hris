import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  createRole,
  deleteRole,
  getRoles,
  setRolePermissions,
  updateRole,
} from "@/features/identity/roles/api/role-api"
import type { CreateRoleInput, EditRoleInput } from "@/features/identity/roles/schemas/role-schema"

export const rolesQueryKey = ["identity", "roles"] as const

function useInvalidateRoles() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: rolesQueryKey })
    void queryClient.invalidateQueries({ queryKey: ["identity", "users"] })
  }
}

export function useRoles() {
  return {
    query: useQuery({
      queryKey: rolesQueryKey,
      queryFn: ({ signal }) => getRoles(signal),
      retry: false,
    }),
  }
}

export function useCreateRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({
    mutationFn: (values: CreateRoleInput) => createRole(values),
    onSuccess: invalidate,
  })
}

export function useUpdateRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({
    mutationFn: ({ id, values, rowVersion }: {
      id: string
      values: EditRoleInput
      rowVersion: string
    }) => updateRole(id, {
      name: values.name.trim(),
      description: values.description?.trim() || null,
      isActive: values.isActive,
      rowVersion,
    }),
    onSuccess: invalidate,
  })
}

export function useSetRolePermissions() {
  const invalidate = useInvalidateRoles()
  return useMutation({
    mutationFn: ({ id, ids, rowVersion }: { id: string; ids: string[]; rowVersion: string }) =>
      setRolePermissions(id, ids, rowVersion),
    onSuccess: invalidate,
  })
}

export function useDeleteRole() {
  const invalidate = useInvalidateRoles()
  return useMutation({
    mutationFn: deleteRole,
    onSuccess: invalidate,
  })
}
