import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  getDocumentTypes,
  getEmployeeDocuments,
  getRecruitmentCandidateFiles,
  getMyEmployeeDocumentTypes,
  getMyEmployeeDocuments,
} from "@/features/organization/employees/api/employee-document-api"
import { employeeCompletenessQueryKey } from "@/features/organization/employees/hooks/use-employees"
import type {
  EmployeeDocument,
  EmployeeDocumentType,
} from "@/features/organization/employees/schemas/employee-document-schema"

export function employeeDocumentsQueryKey(employeeId: string) {
  return ["organization", "employees", "detail", employeeId, "documents"] as const
}

export function documentTypesQueryKey() {
  return ["organization", "document-types"] as const
}

export function myEmployeeDocumentsQueryKey(employeeId: string) {
  return ["organization", "employees", "self", employeeId, "documents"] as const
}

export function useEmployeeDocuments(employeeId: string | null, enabled = true, selfService = false) {
  return useQuery({
    queryKey: selfService ? myEmployeeDocumentsQueryKey(employeeId ?? "") : employeeDocumentsQueryKey(employeeId ?? ""),
    queryFn: ({ signal }) => selfService ? getMyEmployeeDocuments(signal) : getEmployeeDocuments(employeeId!, signal),
    enabled: Boolean(employeeId) && enabled,
    retry: false,
  })
}

export function useRecruitmentCandidateFiles(employeeId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["organization", "employees", "detail", employeeId ?? "", "recruitment-candidate-files"],
    queryFn: ({ signal }) => getRecruitmentCandidateFiles(employeeId!, signal),
    enabled: Boolean(employeeId) && enabled,
    retry: false,
  })
}

export function useDocumentTypes(enabled = true, selfService = false) {
  return useQuery({
    queryKey: selfService ? [...documentTypesQueryKey(), "self"] : documentTypesQueryKey(),
    queryFn: ({ signal }) => selfService ? getMyEmployeeDocumentTypes(signal) : getDocumentTypes(signal),
    enabled,
    retry: false,
  })
}

export function useEmployeeDocumentMutation<TVariables, TResult = EmployeeDocument>(
  employeeId: string,
  mutationFn: (variables: TVariables) => Promise<TResult>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeeDocumentsQueryKey(employeeId) })
      void queryClient.invalidateQueries({ queryKey: myEmployeeDocumentsQueryKey(employeeId) })
      void queryClient.invalidateQueries({ queryKey: employeeCompletenessQueryKey(employeeId) })
      void queryClient.invalidateQueries({ queryKey: ["organization", "employees", "self", employeeId, "completeness"] })
      void queryClient.invalidateQueries({ queryKey: documentTypesQueryKey() })
    },
  })
}

export function useDocumentTypeMutation<TVariables, TResult = EmployeeDocumentType>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: documentTypesQueryKey() })
      void queryClient.invalidateQueries({ queryKey: ["organization", "employees", "detail"] })
    },
  })
}
