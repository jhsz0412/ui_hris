import { useQuery } from "@tanstack/react-query"
import { getEmployees } from "@/features/organization/employees/api/employee-api"

export const employeesQueryKey = ["organization", "employees"] as const

export function useEmployees() {
  return useQuery({
    queryKey: employeesQueryKey,
    queryFn: ({ signal }) => getEmployees(signal),
    retry: false,
  })
}
