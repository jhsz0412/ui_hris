import { apiRequest } from "@/services/api-client"

export type Investigation = {
  id: string
  caseId: string
  investigatorEmployeeId: string
  scope: string
  interviewNotes: string | null
  summary: string | null
  recommendation: string | null
  startedDate: string
  completedDate: string | null
  rowVersion: string
  approvalRequestId: string | null
  submissionKey: string | null
  submissionFailure: string | null
  findings: { id: string; allegation: string; status: string; rationale: string | null }[]
}

export type Decision = {
  id: string
  decisionNumber: string
  caseId: string
  respondentEmployeeId: string
  investigationId: string | null
  decisionText: string
  outcomeRemarks: string | null
  status: string
  issuanceDate: string | null
  serviceDate: string | null
  rowVersion: string
  approvalRequestId: string | null
  submissionKey: string | null
  submissionFailure: string | null
}

export const investigationsApi = {
  list: (companyId: string, signal?: AbortSignal) =>
    apiRequest<Investigation[]>("/api/employee-relations/investigations", { signal, companyId, companyIds: [companyId] }),
  save: (companyId: string, input: {
    caseId: string
    investigatorEmployeeId: string
    scope: string
    interviewNotes: string | null
    summary: string | null
    recommendation: string | null
    startedDate: string
    completedDate: string | null
  }) =>
    apiRequest<Investigation>("/api/employee-relations/investigations",
      { method: "POST", body: input, companyId }),
  decisions: (companyId: string, signal?: AbortSignal) =>
    apiRequest<Decision[]>("/api/employee-relations/decisions", { signal, companyId, companyIds: [companyId] }),
  saveDecision: (companyId: string, input: {
    decisionNumber: string
    caseId: string
    respondentEmployeeId: string
    investigationId: string | null
    decisionText: string
    outcomeRemarks: string | null
  }) =>
    apiRequest<Decision>("/api/employee-relations/decisions",
      { method: "POST", body: input, companyId }),
  submitDecision: (companyId: string, id: string, rowVersion: string) =>
    apiRequest<Decision>(`/api/employee-relations/decisions/${id}/submit`,
      { method: "POST", body: { rowVersion }, companyId }),
}
