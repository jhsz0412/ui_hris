import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  archiveEmployee,
  createEmployee,
  getEmployee,
  getEmployeeDirectory,
  getEmployees,
  getSeparationReasons,
  getWorkLocations,
  updateEmployee,
} from "@/features/organization/employees/api/employee-api"
import type {
  EmployeeDirectoryQuery,
  EmployeePayload,
} from "@/features/organization/employees/schemas/employee-schema"

export const employeesQueryKey = ["organization", "employees"] as const
export const workLocationsQueryKey = ["organization", "work-locations"] as const
export const separationReasonsQueryKey = ["organization", "separation-reasons"] as const

export function useEmployees(enabled = true) {
  return useQuery({
    queryKey: employeesQueryKey,
    queryFn: ({ signal }) => getEmployees(signal),
    enabled,
    retry: false,
  })
}

export function useEmployeeDirectory(query: EmployeeDirectoryQuery) {
  return useQuery({
    queryKey: ["organization", "employees", "directory", query],
    queryFn: ({ signal }) => getEmployeeDirectory(query, signal),
    placeholderData: keepPreviousData,
    retry: false,
  })
}

export function useEmployee(id: string | null) {
  return useQuery({
    queryKey: ["organization", "employees", "detail", id],
    queryFn: ({ signal }) => getEmployee(id!, signal),
    enabled: Boolean(id),
    retry: false,
  })
}

export function useWorkLocations(enabled = true) {
  return useQuery({
    queryKey: workLocationsQueryKey,
    queryFn: ({ signal }) => getWorkLocations(signal),
    enabled,
    retry: false,
  })
}

export function useSeparationReasons(enabled = true) {
  return useQuery({
    queryKey: separationReasonsQueryKey,
    queryFn: ({ signal }) => getSeparationReasons(signal),
    enabled,
    retry: false,
  })
}

export function useSaveEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id?: string; values: EmployeePayload }) =>
      id ? updateEmployee(id, values) : createEmployee(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeesQueryKey })
    },
  })
}

export function useArchiveEmployee() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: { id: string; rowVersion: string }) =>
      archiveEmployee(values.id, values.rowVersion),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeesQueryKey })
    },
  })
}
