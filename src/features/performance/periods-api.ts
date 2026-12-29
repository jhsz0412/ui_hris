import { apiRequest } from "@/services/api-client"
import type { Applicability, PerformanceChoice, TemplateRevision } from "./templates-api"

export type Deadlines = { goalSetting: string; selfAssessment: string; supervisor: string; finalReview: string }
export type PeriodInput = {
  name: string; coverageStart: string; coverageEnd: string; deadlines: Deadlines; templateRevisionId: string
  departmentId: string | null; positionId: string | null; employmentTypeId: string | null
}
export type Period = PeriodInput & {
  id: string; evaluationTypeId: string; status: number; assigned: number; cancelled: number; rowVersion: string
}
export type PeriodTemplate = {
  revisionId: string; name: string; code: string; number: number; evaluationType: string
  departmentId: string | null; positionId: string | null; employmentTypeId: string | null
}
export type Candidate = {
  id: string; name: string; employeeNumber: string; department: string; reviewerName: string | null; alreadyAssigned: boolean
  probationary: boolean; onboardingStatus: string | null
}
export type EmploymentSnapshot = {
  employeeId: string; employeeNumber: string; employeeName: string; departmentId: string; departmentName: string
  positionId: string; positionName: string; employmentTypeId: string; employmentTypeName: string
}
export type EvaluationRow = {
  id: string; periodId: string; periodName: string; employment: EmploymentSnapshot; reviewerEmployeeId: string
  reviewerName: string; status: number; rowVersion: string
}
export type HistoryItem = {
  action: string; actorUserId: string; occurredAtUtc: string; reason: string | null
  previousReviewerId: string | null; newReviewerId: string | null
}
export type EvaluationDetail = { evaluation: EvaluationRow; template: TemplateRevision; deadlines: Deadlines; history: HistoryItem[] }
export type PeriodAction = "open" | "review" | "close" | "cancel" | "extend"

const root = "/api/performance"
const read = <T>(companyId: string, path: string, signal: AbortSignal) =>
  apiRequest<T>(root + path, { companyId, companyIds: [companyId], signal })
const write = <T>(companyId: string, path: string, body: object, method: "POST" | "PUT" = "POST") =>
  apiRequest<T>(root + path, { companyId, method, body })

export const periodsApi = {
  list: (company: string, signal: AbortSignal) => read<Period[]>(company, "/periods", signal),
  options: (company: string, signal: AbortSignal) =>
    read<{ templates: PeriodTemplate[]; applicability: Applicability }>(company, "/periods/options", signal),
  save: (company: string, input: PeriodInput, existing?: Period) => write<string>(company,
    "/periods" + (existing ? "/" + existing.id : ""), { ...input, rowVersion: existing?.rowVersion }, existing ? "PUT" : "POST"),
  action: (company: string, period: Period, action: PeriodAction, reason?: string, deadlines?: Deadlines) =>
    write<string>(company, "/periods/" + period.id + "/commands", { action, reason, deadlines, rowVersion: period.rowVersion }),
  candidates: (company: string, period: string, signal: AbortSignal) => read<Candidate[]>(company, "/periods/" + period + "/candidates", signal),
  assign: (company: string, period: Period, employeeIds: string[], distinctKey?: string, reason?: string) =>
    write<string[]>(company, "/periods/" + period.id + "/assignments", { employeeIds, distinctKey, reason, rowVersion: period.rowVersion }),
  history: (company: string, period: string, signal: AbortSignal) =>
    read<HistoryItem[]>(company, "/periods/" + period + "/history", signal),
  evaluations: (company: string, signal: AbortSignal, params: URLSearchParams) =>
    read<EvaluationRow[]>(company, "/evaluations?" + params.toString(), signal),
  detail: (company: string, evaluation: string, signal: AbortSignal) =>
    read<EvaluationDetail>(company, "/evaluations/" + evaluation, signal),
  reviewers: (company: string, evaluation: string, signal: AbortSignal) =>
    read<PerformanceChoice[]>(company, "/evaluations/" + evaluation + "/reviewers", signal),
  evaluationAction: (company: string, evaluation: EvaluationRow, action: "cancel" | "reassign", reason: string, reviewerEmployeeId?: string) =>
    write<string>(company, "/evaluations/" + evaluation.id + "/commands", { action, reason, reviewerEmployeeId, rowVersion: evaluation.rowVersion }),
}
