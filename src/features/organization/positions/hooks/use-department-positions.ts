import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  deleteDepartmentPosition,
  getDepartmentPositions,
  setDepartmentPositionStatus,
} from "@/features/organization/positions/api/department-position-api"
import {
  departmentPositionsQueryKey,
  positionsQueryKey,
} from "@/features/organization/positions/hooks/query-keys"

export function useDepartmentPositions(enabled = true) {
  return useQuery({
    queryKey: departmentPositionsQueryKey,
    queryFn: ({ signal }) => getDepartmentPositions(signal),
    enabled,
    retry: false,
  })
}

export function useDepartmentPositionStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: { id: string; isActive: boolean; rowVersion: string }) =>
      setDepartmentPositionStatus(values.id, { isActive: values.isActive, rowVersion: values.rowVersion }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: departmentPositionsQueryKey })
      void queryClient.invalidateQueries({ queryKey: positionsQueryKey })
    },
  })
}

export function useDeleteDepartmentPosition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteDepartmentPosition(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: departmentPositionsQueryKey })
      void queryClient.invalidateQueries({ queryKey: positionsQueryKey })
    },
  })
}
