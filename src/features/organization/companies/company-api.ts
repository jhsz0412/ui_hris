import { useQuery } from "@tanstack/react-query"
import { apiRequest } from "@/services/api-client"

export type Company = {
  id: string; code: string; legalName: string; displayName: string; address: string | null
  country: string; currency: string; timeZone: string; isActive: boolean; rowVersion: string
  logoUrl: string | null
}
export const useCompanies = () => useQuery({ queryKey: ["companies", "available"],
  queryFn: async ({ signal }) => {
    const companies = await apiRequest<Company[]>("/api/companies/available", { signal, companyId: null })
    if (!Array.isArray(companies)) throw new Error("Could not load authorized companies.")
    return companies
  },
  retry: false, refetchInterval: 30000,
})
