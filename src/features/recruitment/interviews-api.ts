import { apiRequest } from "@/services/api-client"

export type InterviewOption = { id: string; name: string }
export type Competency = { id: string; name: string; description: string | null }
export type Scorecard = { id: string; name: string; typeId: string; competencies: Competency[]; isActive: boolean; rowVersion: string }
export type InterviewApplicationOption = { id: string; number: string; candidateName: string; vacancyTitle: string; stage: string }
export type InterviewOptions = {
  types: InterviewOption[]
  interviewers: InterviewOption[]
  scorecards: Scorecard[]
  applications: InterviewApplicationOption[]
  timeZoneId: string
  canManageCompany: boolean
}
export type InterviewSummary = {
  id: string
  applicationId: string
  applicationNumber: string
  candidateName: string
  vacancyId: string
  vacancyTitle: string
  round: number
  typeId: string
  typeName: string
  startsAtUtc: string
  endsAtUtc: string
  timeZoneId: string
  location: string | null
  meetingUrl: string | null
  instructions: string | null
  status: string
  candidateConfirmation: string
  attendance: string
  interviewers: InterviewOption[]
  rowVersion: string
}
export type InterviewRating = { competencyId: string; score: number; comment: string | null }
export type InterviewEvaluation = {
  id: string
  evaluatorId: string
  evaluatorName: string
  status: string
  recommendation: string | null
  summary: string | null
  ratings: InterviewRating[]
  submittedAtUtc: string | null
  rowVersion: string
}
export type InterviewDetail = {
  interview: InterviewSummary
  scorecard: { templateId: string; name: string; competencies: Competency[] } | null
  evaluations: InterviewEvaluation[]
  history: { id: string; action: string; note: string | null; actorId: string; occurredAtUtc: string }[]
}
export type InterviewFilter = { from: string; to: string; status: string }
export type InterviewSchedule = {
  applicationId: string
  round: number
  typeId: string
  startsAtLocal: string
  endsAtLocal: string
  interviewerIds: string[]
  location: string | null
  meetingUrl: string | null
  instructions: string | null
  scorecardTemplateId: string | null
}
export type ScorecardInput = { name: string; typeId: string; competencies: Competency[]; isActive: boolean; rowVersion: string | null }

export function interviewsApi(companyId: string) {
  const root = "/api/recruitment/interviews"
  const read = (signal?: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
  const query = (filters: InterviewFilter) => new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
  return {
    list: (filters: InterviewFilter, mine: boolean, signal: AbortSignal) =>
      apiRequest<InterviewSummary[]>(`${root}${mine ? "/mine" : ""}?${query(filters)}`, read(signal)),
    options: (signal: AbortSignal) => apiRequest<InterviewOptions>(`${root}/options`, read(signal)),
    detail: (id: string, mine: boolean, signal: AbortSignal) =>
      apiRequest<InterviewDetail>(`${root}/${mine ? "mine/" : ""}${id}`, read(signal)),
    schedule: (body: InterviewSchedule) =>
      apiRequest<InterviewSummary>(root, { method: "POST", companyId, body }),
    reschedule: (id: string, body: { startsAtLocal: string; endsAtLocal: string; location: string | null; meetingUrl: string | null; instructions: string | null; rowVersion: string }) =>
      apiRequest<InterviewSummary>(`${root}/${id}/reschedule`, { method: "PUT", companyId, body }),
    cancel: (id: string, reason: string, rowVersion: string) =>
      apiRequest<void>(`${root}/${id}/cancel`, { method: "PUT", companyId, body: { reason, rowVersion } }),
    confirm: (id: string, confirmation: string, rowVersion: string) =>
      apiRequest<void>(`${root}/${id}/confirmation`, { method: "PUT", companyId, body: { confirmation, rowVersion } }),
    attendance: (id: string, attendance: string, rowVersion: string) =>
      apiRequest<void>(`${root}/${id}/attendance`, { method: "PUT", companyId, body: { attendance, rowVersion } }),
    evaluation: (id: string, body: { ratings: InterviewRating[]; summary: string; recommendation: string | null; submit: boolean; rowVersion: string | null }) =>
      apiRequest<InterviewEvaluation>(`${root}/${id}/evaluation`, { method: "PUT", companyId, body }),
    templates: (signal: AbortSignal) => apiRequest<Scorecard[]>(`${root}/templates`, read(signal)),
    saveTemplate: (id: string | null, body: ScorecardInput) =>
      apiRequest<Scorecard>(id ? `${root}/templates/${id}` : `${root}/templates`, { method: id ? "PUT" : "POST", companyId, body }),
  }
}
