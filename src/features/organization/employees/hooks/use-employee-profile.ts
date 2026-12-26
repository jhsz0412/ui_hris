import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { getEmployeeProfile } from "@/features/organization/employees/api/employee-profile-api"
import { employeesQueryKey } from "@/features/organization/employees/hooks/use-employees"
import type { EmployeeProfile } from "@/features/organization/employees/schemas/employee-profile-schema"

export function employeeProfileQueryKey(employeeId: string) {
  return ["organization", "employees", "detail", employeeId, "profile"] as const
}

export function useEmployeeProfile(employeeId: string | null, enabled = true) {
  return useQuery({
    queryKey: employeeProfileQueryKey(employeeId ?? ""),
    queryFn: ({ signal }) => getEmployeeProfile(employeeId!, signal),
    enabled: Boolean(employeeId) && enabled,
    retry: false,
  })
}

export function useEmployeeProfileMutation<TVariables>(
  employeeId: string,
  mutationFn: (variables: TVariables) => Promise<EmployeeProfile>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: profile => {
      queryClient.setQueryData(employeeProfileQueryKey(employeeId), profile)
      // Profile writes also mirror legacy master fields, so refresh the directory and detail queries.
      void queryClient.invalidateQueries({ queryKey: employeesQueryKey })
    },
  })
}
