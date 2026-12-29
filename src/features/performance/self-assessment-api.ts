import { apiRequest } from "@/services/api-client"
import type { Evidence } from "./goals-api"
import type { RatingLevel, TemplateDefinition } from "./templates-api"

export type AssessmentRating = { category: number; criterion: number; rating: number | null; remarks: string | null }
export type AssessmentDocument = { documentId: string; versionId: string }
export type AssessmentContent = {
  accomplishments: string | null; challenges: string | null; strengths: string | null; developmentNeeds: string | null
  ratings: AssessmentRating[]; documents: AssessmentDocument[]
}
export type AssessmentVersion = {
  number: number; submittedAtUtc: string; content: AssessmentContent
  goalProgress: { goalId: string; title: string; actual: number | null; attainment: number | null; remarks: string | null }[]
}
export type AssessmentReview = {
  status: number | null; rowVersion: string | null; history: AssessmentVersion[]; returnReason: string | null
  assignedReviewer: boolean; canReturn: boolean
}
export type OwnAssessment = {
  status: number | null; rowVersion: string | null; content: AssessmentContent | null; history: AssessmentVersion[]
  returnReason: string | null; today: string; deadline: string; editable: boolean; template: TemplateDefinition
  levels: RatingLevel[]; evidence: Evidence[]
}

const path = (id: string, own: boolean) => "/api/performance/" + (own ? "mine/" : "evaluations/") + id + "/self-assessment"

export const assessmentsApi = {
  own: (companyId: string, id: string, signal: AbortSignal) =>
    apiRequest<OwnAssessment>(path(id, true), { companyId, companyIds: [companyId], signal }),
  reviewer: (companyId: string, id: string, signal: AbortSignal) =>
    apiRequest<AssessmentReview>(path(id, false), { companyId, companyIds: [companyId], signal }),
  save: (companyId: string, id: string, content: AssessmentContent, rowVersion: string | null, submit: boolean) =>
    apiRequest<string>(path(id, true), { companyId, method: "PUT", body: { content, rowVersion, submit } }),
  return: (companyId: string, id: string, rowVersion: string, reason: string) =>
    apiRequest<string>(path(id, false) + "/return", { companyId, method: "POST", body: { rowVersion, reason } }),
}
