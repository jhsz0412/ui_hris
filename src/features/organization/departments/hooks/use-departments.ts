import { useQuery } from "@tanstack/react-query"
import { getDepartments } from "@/features/organization/departments/api/department-api"

export const departmentsQueryKey = ["organization", "departments"] as const

export function useDepartments() {
  return useQuery({
    queryKey: departmentsQueryKey,
    queryFn: ({ signal }) => getDepartments(signal),
    retry: false,
  })
}
