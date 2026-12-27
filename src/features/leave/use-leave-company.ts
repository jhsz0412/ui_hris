import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"

export function useLeaveCompany() {
  const companies = useCompanyIds()
  const writeCompany = useWriteCompanyId()
  const generation = useCompanyGeneration()
  return { company: companies.length === 1 ? companies[0] : writeCompany, writeCompany, generation }
}
