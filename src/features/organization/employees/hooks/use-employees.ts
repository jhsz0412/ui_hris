import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  archiveEmployee,
  changeEmployeeAssignment,
  changeEmployeeEmploymentStatus,
  createEmployee,
  getEmployee,
  getEmployeeAssignments,
  getEmployeeCompleteness,
  getEmployeeDirectory,
  getEmployeeEmploymentHistory,
  getEmployees,
  getMyEmployeeCompleteness,
  getSeparationReasons,
  getWorkLocations,
  updateEmployee,
} from "@/features/organization/employees/api/employee-api"
import type {
  EmployeeAssignmentPayload,
  EmployeeDirectoryQuery,
  EmployeePayload,
  EmploymentStatusChangePayload,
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

export function employeeCompletenessQueryKey(id: string) {
  return ["organization", "employees", "detail", id, "completeness"] as const
}

export function useEmployeeCompleteness(id: string | null, enabled = true) {
  return useQuery({
    queryKey: employeeCompletenessQueryKey(id ?? ""),
    queryFn: ({ signal }) => getEmployeeCompleteness(id!, signal),
    enabled: Boolean(id) && enabled,
    retry: false,
  })
}

export function useMyEmployeeCompleteness(employeeId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["organization", "employees", "self", employeeId ?? "", "completeness"],
    queryFn: ({ signal }) => getMyEmployeeCompleteness(signal),
    enabled: Boolean(employeeId) && enabled,
    retry: false,
  })
}

export function employeeAssignmentsQueryKey(id: string) {
  return ["organization", "employees", "detail", id, "assignments"] as const
}

export function employeeEmploymentHistoryQueryKey(id: string) {
  return ["organization", "employees", "detail", id, "employment-history"] as const
}

export function useEmployeeAssignments(id: string | null, enabled = true) {
  return useQuery({
    queryKey: employeeAssignmentsQueryKey(id ?? ""),
    queryFn: ({ signal }) => getEmployeeAssignments(id!, signal),
    enabled: Boolean(id) && enabled,
    retry: false,
  })
}

export function useEmployeeEmploymentHistory(id: string | null, enabled = true) {
  return useQuery({
    queryKey: employeeEmploymentHistoryQueryKey(id ?? ""),
    queryFn: ({ signal }) => getEmployeeEmploymentHistory(id!, signal),
    enabled: Boolean(id) && enabled,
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

export function useChangeEmployeeAssignment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: { id: string; payload: EmployeeAssignmentPayload }) =>
      changeEmployeeAssignment(values.id, values.payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeesQueryKey })
    },
  })
}

export function useChangeEmployeeEmploymentStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: { id: string; payload: EmploymentStatusChangePayload }) =>
      changeEmployeeEmploymentStatus(values.id, values.payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeesQueryKey })
    },
  })
}
