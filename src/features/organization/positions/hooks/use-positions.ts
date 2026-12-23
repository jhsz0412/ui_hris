import { useQuery } from "@tanstack/react-query"
import { getPositions } from "@/features/organization/positions/api/position-api"

export const positionsQueryKey = ["organization", "positions"] as const

export function usePositions() {
  return useQuery({
    queryKey: positionsQueryKey,
    queryFn: ({ signal }) => getPositions(signal),
    retry: false,
  })
}
