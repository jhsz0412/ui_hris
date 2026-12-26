import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  deleteDepartment,
  getDepartments,
  setDepartmentStatus,
} from "@/features/organization/departments/api/department-api"

export const departmentsQueryKey = ["organization", "departments"] as const

export function useDepartments(enabled = true) {
  return useQuery({
    queryKey: departmentsQueryKey,
    queryFn: ({ signal }) => getDepartments(signal),
    enabled,
    retry: false,
  })
}

export function useDepartmentStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: { id: string; isActive: boolean; rowVersion: string }) =>
      setDepartmentStatus(values.id, { isActive: values.isActive, rowVersion: values.rowVersion }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: departmentsQueryKey }),
  })
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteDepartment(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: departmentsQueryKey }),
  })
}
