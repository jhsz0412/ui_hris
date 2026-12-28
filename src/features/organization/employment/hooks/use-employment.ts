import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { usePermission } from "@/features/auth/hooks/use-account"
import {
  deleteEmploymentStatus,
  deleteEmploymentType,
  getEmploymentStatuses,
  getEmploymentTypes,
  setEmploymentStatusState,
  setEmploymentTypeStatus,
} from "@/features/organization/employment/api/employment-api"
import {
  employmentStatusesQueryKey,
  employmentTypesQueryKey,
} from "@/features/organization/employment/hooks/query-keys"
import type { EmploymentStatus, EmploymentType } from "@/features/organization/employment/schemas/employment-schema"

export function useEmploymentTypes(enabled = true) {
  return useQuery({
    queryKey: employmentTypesQueryKey,
    queryFn: ({ signal }) => getEmploymentTypes(signal),
    enabled,
    retry: false,
  })
}

export function useEmploymentStatuses(enabled = true) {
  return useQuery({
    queryKey: employmentStatusesQueryKey,
    queryFn: ({ signal }) => getEmploymentStatuses(signal),
    enabled,
    retry: false,
  })
}

// Shared read access for employee forms that select employment classifications.
export function useEmploymentReferences(enabled = true) {
  const canRead = usePermission("employment.read")
  const types = useQuery({
    queryKey: employmentTypesQueryKey,
    queryFn: ({ signal }) => getEmploymentTypes(signal),
    enabled: enabled && canRead,
    retry: false,
  })
  const statuses = useQuery({
    queryKey: employmentStatusesQueryKey,
    queryFn: ({ signal }) => getEmploymentStatuses(signal),
    enabled: enabled && canRead,
    retry: false,
  })
  return { types, statuses }
}

export function selectableEmploymentTypes(types: EmploymentType[]): EmploymentType[] {
  return types.filter(type => type.isActive)
}

export function selectableEmploymentStatuses(
  statuses: EmploymentStatus[],
  currentStatusId?: string | null,
): EmploymentStatus[] {
  if (!currentStatusId) return statuses.filter(status => status.isActive)
  const current = statuses.find(status => status.id === currentStatusId)
  const allowed = new Set(current?.allowedTransitionIds ?? [])
  return statuses.filter(status =>
    status.id === currentStatusId || (status.isActive && allowed.has(status.id)))
}

export function useEmploymentTypeStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: { id: string; isActive: boolean; rowVersion: string }) =>
      setEmploymentTypeStatus(values.id, { isActive: values.isActive, rowVersion: values.rowVersion }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employmentTypesQueryKey })
    },
  })
}

export function useDeleteEmploymentType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteEmploymentType(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employmentTypesQueryKey })
    },
  })
}

export function useEmploymentStatusState() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: { id: string; isActive: boolean; rowVersion: string }) =>
      setEmploymentStatusState(values.id, { isActive: values.isActive, rowVersion: values.rowVersion }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employmentStatusesQueryKey })
    },
  })
}

export function useDeleteEmploymentStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteEmploymentStatus(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employmentStatusesQueryKey })
    },
  })
}
