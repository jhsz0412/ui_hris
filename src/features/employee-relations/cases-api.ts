import { apiRequest } from "@/services/api-client"

export type DisciplinaryCase = {
  id: string
  caseNumber: string
  respondentEmployeeId: string
  assignedInvestigatorEmployeeId: string | null
  priority: string
  allegations: string
  remarks: string | null
  status: string
  openedDate: string
  targetDecisionDate: string | null
  closedDate: string | null
  closureReasonId: string | null
  closureRemarks: string | null
  createdAtUtc: string
  updatedAtUtc: string | null
  rowVersion: string
  incidents: { id: string; incidentReportId: string; linkedAtUtc: string }[]
  assignments: { id: string; investigatorEmployeeId: string; assignedDate: string; endDate: string | null; isActive: boolean; remarks: string | null }[]
  history: { id: string; eventType: string; details: string; occurredAtUtc: string }[]
}

const root = "/api/employee-relations/cases"
export const casesApi = {
  list: (companyId: string, status?: string, signal?: AbortSignal) =>
    apiRequest<DisciplinaryCase[]>(root + (status ? `?status=${status}` : ""), { signal, companyId, companyIds: [companyId] }),
  get: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<DisciplinaryCase>(`${root}/${id}`, { signal, companyId, companyIds: [companyId] }),
  save: (companyId: string, input: {
    caseNumber: string
    respondentEmployeeId: string
    assignedInvestigatorEmployeeId: string | null
    priority: string
    allegations: string
    remarks: string | null
    openedDate: string
    targetDecisionDate: string | null
    incidentIds: string[] | null
    rowVersion?: string
  }, id?: string) =>
    apiRequest<DisciplinaryCase>(id ? `${root}/${id}` : root,
      { method: id ? "PUT" : "POST", body: input, companyId }),
  assign: (companyId: string, id: string, investigatorEmployeeId: string, assignedDate: string,
    endDate: string | null, remarks: string | null, rowVersion: string) =>
    apiRequest<DisciplinaryCase>(`${root}/${id}/assign`,
      { method: "POST", body: { investigatorEmployeeId, assignedDate, endDate, remarks, rowVersion }, companyId }),
  status: (companyId: string, id: string, status: string, closureReasonId: string | null,
    closureRemarks: string | null, rowVersion: string) =>
    apiRequest<DisciplinaryCase>(`${root}/${id}/status`,
      { method: "POST", body: { status, closureReasonId, closureRemarks, rowVersion }, companyId }),
}
