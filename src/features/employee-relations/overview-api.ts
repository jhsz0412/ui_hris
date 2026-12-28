import { apiRequest } from "@/services/api-client"

export type EmployeeRelationsOverview = {
  reportedIncidents: number
  openCases: number
  pendingNteResponses: number
  overdueNteResponses: number
  ongoingInvestigations: number
  pendingDecisions: number
  scheduledActions: number
  closedCases: number
}

export type EmployeeRelationsHistoryEntry = {
  id: string
  caseId: string
  caseNumber: string
  respondentEmployeeId: string
  eventType: string
  details: string
  occurredAtUtc: string
}

export const employeeRelationsOverviewApi = {
  overview: (companyId: string, signal?: AbortSignal) =>
    apiRequest<EmployeeRelationsOverview>("/api/employee-relations/overview",
      { signal, companyId, companyIds: [companyId] }),
  history: (companyId: string, employeeId?: string, signal?: AbortSignal) =>
    apiRequest<EmployeeRelationsHistoryEntry[]>(`/api/employee-relations/history${employeeId ? `?employeeId=${employeeId}` : ""}`,
      { signal, companyId, companyIds: [companyId] }),
}
