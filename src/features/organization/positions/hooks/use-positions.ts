import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  deletePosition,
  getPositions,
  setPositionStatus,
} from "@/features/organization/positions/api/position-api"
import {
  departmentPositionsQueryKey,
  positionsQueryKey,
} from "@/features/organization/positions/hooks/query-keys"

export function usePositions(enabled = true) {
  return useQuery({
    queryKey: positionsQueryKey,
    queryFn: ({ signal }) => getPositions(signal),
    enabled,
    retry: false,
  })
}

export function usePositionStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: { id: string; isActive: boolean; rowVersion: string }) =>
      setPositionStatus(values.id, { isActive: values.isActive, rowVersion: values.rowVersion }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: positionsQueryKey })
      void queryClient.invalidateQueries({ queryKey: departmentPositionsQueryKey })
    },
  })
}

export function useDeletePosition() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deletePosition(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: positionsQueryKey })
      void queryClient.invalidateQueries({ queryKey: departmentPositionsQueryKey })
    },
  })
}
