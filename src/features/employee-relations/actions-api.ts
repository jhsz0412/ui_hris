import { apiRequest } from "@/services/api-client"

export type DisciplinaryAction = {
  id: string
  actionNumber: string
  caseId: string
  decisionId: string
  employeeId: string
  actionTypeId: string
  reason: string
  effectiveDate: string
  endDate: string | null
  status: string
  executionNotes: string | null
  executedAtUtc: string | null
  rowVersion: string
  history: { id: string; eventType: string; details: string; occurredAtUtc: string }[]
}

const root = "/api/employee-relations/actions"
export const actionsApi = {
  list: (companyId: string, signal?: AbortSignal) =>
    apiRequest<DisciplinaryAction[]>(root, { signal, companyId, companyIds: [companyId] }),
  save: (companyId: string, input: {
    actionNumber: string
    caseId: string
    decisionId: string
    employeeId: string
    actionTypeId: string
    reason: string
    effectiveDate: string
    endDate: string | null
  }) =>
    apiRequest<DisciplinaryAction>(root, { method: "POST", body: input, companyId }),
  execute: (companyId: string, id: string, status: "Scheduled" | "Executed" | "Failed" | "Cancelled",
    executionNotes: string | null, rowVersion: string) =>
    apiRequest<DisciplinaryAction>(`${root}/${id}/execute`,
      { method: "POST", body: { status, executionNotes, rowVersion }, companyId }),
}
