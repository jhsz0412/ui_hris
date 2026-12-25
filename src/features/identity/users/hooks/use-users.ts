import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useIdentityDirectory } from "@/features/identity/directory"
import { createUser, deleteUser, getUsers } from "@/features/identity/users/api/user-api"
import type { CreateUserInput } from "@/features/identity/users/schemas/user-schema"

export const usersQueryKey = ["identity", "users"] as const

function useInvalidateUsers() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: usersQueryKey })
    void queryClient.invalidateQueries({ queryKey: ["identity", "roles"] })
  }
}

export function useUsers() {
  return useIdentityDirectory(usersQueryKey, getUsers)
}

export function useCreateUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: (values: CreateUserInput) => createUser({
      username: values.username,
      password: values.password || undefined,
      employeeId: values.employeeId || null,
      email: values.email || null,
      mustChangePassword: values.mustChangePassword,
      invite: values.invite,
    }),
    onSuccess: invalidate,
  })
}

export function useDeleteUser() {
  const invalidate = useInvalidateUsers()
  return useMutation({
    mutationFn: deleteUser,
    onSuccess: invalidate,
  })
}
