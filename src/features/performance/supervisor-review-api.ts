import { apiRequest } from "@/services/api-client"
import type { EvaluationRow } from "./periods-api"
import type { AssessmentRating, AssessmentVersion } from "./self-assessment-api"
import type { RatingLevel, TemplateDefinition } from "./templates-api"

export type Score = {
  rating: number; classification: string
  categories: { category: number; rating: number; contribution: number }[]
  criteria: { category: number; criterion: number; rating: number; effectiveWeight: number; contribution: number }[]
}
export type SupervisorCriterion = AssessmentRating & { notApplicable: boolean; exclusionReason: string | null }
export type SupervisorContent = {
  criteria: SupervisorCriterion[]; feedback: string | null; recommendations: string | null; personnelRecommendation?: number | null
}
export type SupervisorSubmission = {
  number: number; submittedAtUtc: string; content: SupervisorContent; score: Score; goals: AssessmentVersion["goalProgress"]
}
export type SupervisorReview = {
  status: number | null; draft: SupervisorContent | null; rowVersion: string | null
  history: SupervisorSubmission[]; selfRatings: AssessmentRating[]; selfScore: Score | null; returnReason: string | null
  levels: RatingLevel[]; template: TemplateDefinition; deadline: string; editable: boolean; canReturn: boolean; assignedReviewer: boolean
}

const root = "/api/performance/evaluations"
const path = (id: string) => root + "/" + id + "/supervisor-review"

export const supervisorApi = {
  queue: (companyId: string, period: string | null, signal: AbortSignal) => apiRequest<EvaluationRow[]>(
    root + "/review-queue" + (period ? "?" + new URLSearchParams({ period }) : ""), { companyId, companyIds: [companyId], signal }),
  read: (companyId: string, id: string, signal: AbortSignal) =>
    apiRequest<SupervisorReview>(path(id), { companyId, companyIds: [companyId], signal }),
  preview: (companyId: string, id: string, content: SupervisorContent) =>
    apiRequest<Score>(path(id) + "/preview", { companyId, method: "POST", body: content }),
  save: (companyId: string, id: string, content: SupervisorContent, rowVersion: string | null, submit: boolean) =>
    apiRequest<string>(path(id), { companyId, method: "PUT", body: { content, rowVersion, submit } }),
  return: (companyId: string, id: string, rowVersion: string, reason: string) =>
    apiRequest<string>(path(id) + "/return", { companyId, method: "POST", body: { rowVersion, reason } }),
}
