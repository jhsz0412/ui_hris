import { apiRequest } from "@/services/api-client"

export type Notice = {
  id: string
  noticeNumber: string
  caseId: string
  respondentEmployeeId: string
  allegations: string
  instructions: string
  issuanceDate: string
  serviceDate: string | null
  responseDeadline: string
  status: string
  approvalRequestId: string | null
  submissionKey: string | null
  submissionFailure: string | null
  issuedAtUtc: string | null
  cancelledAtUtc: string | null
  rowVersion: string
  serviceRecords: { id: string; serviceDate: string; serviceMethod: string; servedToName: string | null }[]
  explanations: { id: string; respondentEmployeeId: string; explanationText: string; submittedAtUtc: string }[]
}

const root = "/api/employee-relations/notices"
export const noticesApi = {
  list: (companyId: string, signal?: AbortSignal) =>
    apiRequest<Notice[]>(root, { signal, companyId, companyIds: [companyId] }),
  my: (companyId: string, signal?: AbortSignal) =>
    apiRequest<Notice[]>(`${root}/my`, { signal, companyId, companyIds: [companyId] }),
  save: (companyId: string, input: {
    noticeNumber: string
    caseId: string
    respondentEmployeeId: string
    allegations: string
    instructions: string
    issuanceDate: string
    responseDays: number
    rowVersion?: string
  }, id?: string) =>
    apiRequest<Notice>(id ? `${root}/${id}` : root,
      { method: id ? "PUT" : "POST", body: input, companyId }),
  issue: (companyId: string, id: string, rowVersion: string) =>
    apiRequest<Notice>(`${root}/${id}/issue`,
      { method: "POST", body: { status: "Authorized", rowVersion }, companyId }),
  submit: (companyId: string, id: string, rowVersion: string) =>
    apiRequest<Notice>(`${root}/${id}/submit`,
      { method: "POST", body: { rowVersion }, companyId }),
  service: (companyId: string, id: string, serviceDate: string, serviceMethod: string,
    servedToName: string | null, rowVersion: string) =>
    apiRequest<Notice>(`${root}/${id}/service`,
      { method: "POST", body: { serviceDate, serviceMethod, servedToName, rowVersion }, companyId }),
  explanation: (companyId: string, id: string, explanationText: string, rowVersion: string) =>
    apiRequest<Notice>(`${root}/${id}/explanation`,
      { method: "POST", body: { explanationText, rowVersion }, companyId }),
}
