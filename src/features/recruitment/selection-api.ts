import { apiRequest } from "@/services/api-client"

export type SelectionRecommendation = 1 | 2 | 3
export type SelectionRole = 1 | 2
export type SelectionVacancy = {
  id: string
  number: string
  title: string
  headcount: number
  remaining: number
  departmentId: string
  positionId: string
  employmentTypeId: string
  targetHiringDate: string
  compensationMin: number | null
  compensationMax: number | null
  currency: string | null
}
export type SelectionOptions = {
  vacancies: SelectionVacancy[]
  canEditCompensation: boolean
  canReadInterviewEvaluations: boolean
  canReadAssessmentResults: boolean
  canReadVerificationFindings: boolean
  today: string
}
export type SelectionItem = {
  id: string
  applicationId: string
  applicationNumber: string
  candidateId: string
  candidateName: string
  vacancyId: string
  vacancyTitle: string
  role: SelectionRole
  recruiterRecommendation: SelectionRecommendation
  hiringManagerRecommendation: SelectionRecommendation
  justification: string
  proposedStartDate: string | null
  proposedCompensation: number | null
  currency: string | null
  status: string
  lastApprovalError: string | null
  approvalRequestId: string | null
  approvalWorkflowVersion: number | null
  createdAtUtc: string
  completedAtUtc: string | null
  rowVersion: string
}
export type SelectionComparison = {
  applicationId: string
  applicationNumber: string
  candidateId: string
  candidateName: string
  vacancyTitle: string
  stage: string
  screeningRecommendation: string | null
  interviewCount: number
  interviewRecommendations: string[]
  averageInterviewRating: number | null
  assessmentCount: number
  completedAssessmentCount: number
  passedAssessmentCount: number | null
  averageAssessmentScore: number | null
  verificationCount: number
  completedVerificationCount: number
  concernVerificationCount: number | null
  requiresApproval: boolean
  existingSelection: SelectionItem | null
  applicationRowVersion: string
}
export type SelectionHistory = {
  action: string
  role: SelectionRole
  status: string
  recruiterRecommendation: SelectionRecommendation
  hiringManagerRecommendation: SelectionRecommendation
  justification: string
  proposedStartDate: string | null
  proposedCompensation: number | null
  currency: string | null
  note: string | null
  occurredAtUtc: string
}
export type SelectionDetail = {
  selection: SelectionItem
  history: SelectionHistory[]
  approval: {
    request: { requestId: string; workflowVersion: number; status: number }
    levels: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[] | null
  } | null
}
export type SelectionInput = {
  applicationId: string
  role: SelectionRole
  recruiterRecommendation: SelectionRecommendation
  hiringManagerRecommendation: SelectionRecommendation
  justification: string
  proposedStartDate: string | null
  proposedCompensation: number | null
  currency: string | null
  rowVersion: string | null
}

const root = "/api/recruitment/selections"

export const candidateSelectionApi = {
  options: (companyId: string, signal: AbortSignal) =>
    apiRequest<SelectionOptions>(`${root}/options`, { companyId, companyIds: [companyId], signal }),
  compare: (companyId: string, vacancyId: string, signal: AbortSignal) =>
    apiRequest<SelectionComparison[]>(`${root}/comparisons?vacancyId=${encodeURIComponent(vacancyId)}&offset=0`,
      { companyId, companyIds: [companyId], signal }),
  list: (companyId: string, vacancyId: string, signal: AbortSignal) =>
    apiRequest<SelectionItem[]>(`${root}?vacancyId=${encodeURIComponent(vacancyId)}&offset=0`,
      { companyId, companyIds: [companyId], signal }),
  get: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<SelectionDetail>(`${root}/${id}`, { companyId, companyIds: [companyId], signal }),
  save: (companyId: string, body: SelectionInput) =>
    apiRequest<SelectionDetail>(root, { method: "POST", companyId, body }),
  submit: (companyId: string, id: string, rowVersion: string) =>
    apiRequest<SelectionDetail>(`${root}/${id}/submit`, { method: "POST", companyId, body: { rowVersion } }),
}
