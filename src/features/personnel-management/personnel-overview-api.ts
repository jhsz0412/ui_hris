import { apiRequest } from "@/services/api-client"

export type PersonnelOverviewFilters = {
  withinDays?: number
  from?: string
  to?: string
  includeGroupCompanies?: boolean
}

export type PersonnelOverviewExpiringItem = {
  id: string
  companyId: string
  companyName: string
  contractNumber: string
  employeeId: string
  employeeNumber: string
  employeeName: string
  contractTypeName: string
  endDate: string
  daysRemaining: number
}

export type PersonnelOverviewActivityItem = {
  id: string
  companyId: string
  companyName: string
  kind: string
  referenceNumber: string
  employeeName: string
  status: string
  effectiveDate: string
  recordedAtUtc: string
}

export type PersonnelOverview = {
  activeContractsCount: number
  upcomingExpirationsCount: number
  expiredContractsCount: number
  pendingContractApprovalsCount: number
  pendingMovementApprovalsCount: number
  scheduledMovementsCount: number
  completedMovementsCount: number
  failedMovementsCount: number
  isGroupSummary: boolean
  companyIds: string[]
  upcomingExpirations: PersonnelOverviewExpiringItem[]
  pendingApprovals: PersonnelOverviewActivityItem[]
  executionFailures: PersonnelOverviewActivityItem[]
  recentActivity: PersonnelOverviewActivityItem[]
}

export type EmploymentHistoryFilters = {
  source?: string
  from?: string
  to?: string
}

export type EmploymentHistoryEntry = {
  id: string
  companyId: string
  companyName: string
  employeeId: string
  employeeNumber: string
  employeeName: string
  departmentId: string | null
  departmentName: string | null
  source: string
  eventType: string
  effectiveDate: string
  endDate: string | null
  title: string
  details: string
  recordedAtUtc: string
}

function queryString(params: Record<string, string | undefined>) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, value)
  })
  return query.size ? `?${query}` : ""
}

export const personnelOverviewApi = {
  overview: (filters: PersonnelOverviewFilters, signal?: AbortSignal) =>
    apiRequest<PersonnelOverview>("/api/personnel/overview" + queryString({
      withinDays: filters.withinDays === undefined ? undefined : String(filters.withinDays),
      from: filters.from,
      to: filters.to,
      includeGroupCompanies: filters.includeGroupCompanies ? "true" : undefined,
    }), { signal }),
  history: (filters: EmploymentHistoryFilters, signal?: AbortSignal) =>
    apiRequest<EmploymentHistoryEntry[]>("/api/personnel/history" + queryString({
      source: filters.source,
      from: filters.from,
      to: filters.to,
    }), { signal }),
}
