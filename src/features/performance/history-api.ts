import { apiRequest } from "@/services/api-client"
import type { PlanRow } from "./plans-api"
import type { PerformanceChoice } from "./templates-api"

type Choice = { id: string; name: string }
export type RatingCohort = {
  periodId: string; periodName: string; departmentId: string; departmentName: string; scaleName: string
  minimum: number; maximum: number; count: number; average: number; distribution: { classification: string; count: number }[]
}
export type Overview = {
  periods: Choice[]; departments: Choice[]; activePeriods: number; assigned: number; pendingSelfAssessment: number
  pendingSupervisor: number; pendingFinalReview: number; pendingApproval: number; completed: number; completionPercent: number
  activePlans: number; overduePlans: number; ratings: RatingCohort[]
}
export type ResultReference = {
  resultId: string; evaluationId: string; periodId: string; periodName: string; evaluationType: string; probationary: boolean
  version: number; rating: number; classification: string; recommendations: string | null
  personnelRecommendation: number | null; releasedAtUtc: string
}
export type EmployeePerformanceHistory = {
  results: ResultReference[]
  plans: Pick<PlanRow, "id" | "title" | "start" | "target" | "status">[]
}
export type RelatedSources = {
  authorizedCases: PerformanceChoice[]; caseId: string | null
  separation: { id: string; status: string; effectiveDate: string } | null
  rowVersion: string
}

const root = "/api/performance"
const read = <T>(companyId: string, path: string, signal: AbortSignal) =>
  apiRequest<T>(root + path, { companyId, companyIds: [companyId], signal })
const sources = (id: string) => "/evaluations/" + id + "/sources"

export const historyApi = {
  overview: (company: string, period: string, department: string, signal: AbortSignal) => {
    const params = new URLSearchParams()
    if (period) params.set("period", period)
    if (department) params.set("department", department)
    return read<Overview>(company, "/overview?" + params, signal)
  },
  employee: (company: string, employee: string, signal: AbortSignal) => read<EmployeePerformanceHistory>(company, "/history/" + employee, signal),
  sources: (company: string, id: string, signal: AbortSignal) => read<RelatedSources>(company, sources(id), signal),
  sourceCommand: (companyId: string, id: string, action: "case" | "separation", caseId: string | null, reason: string, rowVersion: string) =>
    apiRequest<string>(root + sources(id), { companyId, method: "POST", body: { action, caseId, reason, rowVersion } }),
}
