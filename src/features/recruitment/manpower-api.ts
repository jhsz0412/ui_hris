import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"

export type ManpowerStatus = "Draft" | "Submitted" | "UnderApproval" | "Approved" | "Rejected" | "Returned" | "Cancelled"
export type Option = { id: string; name: string }
export type ManpowerOptions = {
  departments: Option[]
  positions: { departmentId: string; positionId: string; name: string }[]
  employmentTypes: Option[]
  employees: (Option & { departmentId: string; positionId: string })[]
  today: string
  reasons: Option[]
  priorities: Option[]
  canEditCompensation: boolean
}
export type ManpowerSummary = {
  id: string; number: string; requesterEmployeeId: string; departmentId: string; positionId: string
  requestedHeadcount: number; approvedHeadcount: number | null; targetHiringDate: string; status: ManpowerStatus; createdAtUtc: string
}
export type ManpowerDetails = {
  departmentId: string; positionId: string; employmentTypeId: string; reasonId: string; priorityId: string
  replacementEmployeeId: string | null; justification: string; headcount: number; targetHiringDate: string
}
export type Compensation = { minimum: number; maximum: number; currency: string }
export type ManpowerAttachment = { id: string; fileName: string; contentType: string; size: number; uploadedAtUtc: string }
export type ManpowerRequest = {
  summary: ManpowerSummary; details: ManpowerDetails; compensation: Compensation | null; rowVersion: string
  approvalRequestId: string | null; approvalWorkflowVersion: number | null; pendingClosure: ManpowerStatus | null
  history: { status: ManpowerStatus; action: string; occurredAtUtc: string; approvalRequestId: string | null; note: string | null }[]
  attachments: ManpowerAttachment[]
}
type ApprovalProgress = {
  levels: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[] | null
}
export type ManpowerInput = { details: ManpowerDetails; compensation?: Compensation; clearCompensation?: boolean; rowVersion?: string }

export function manpowerApi(companyId: string, mine: boolean) {
  const root = "/api/recruitment/manpower"
  const url = (path = "", offset?: number) => `${root}${path}?mine=${mine}${offset === undefined ? "" : `&offset=${offset}`}`
  const read = (signal: AbortSignal) => ({ signal, companyId, companyIds: [companyId] })
  return {
    list: (offset: number, signal: AbortSignal) => apiRequest<ManpowerSummary[]>(url("", offset), read(signal)),
    options: (signal: AbortSignal) => apiRequest<ManpowerOptions>(url("/options"), read(signal)),
    get: (id: string, signal: AbortSignal) => apiRequest<ManpowerRequest>(url(`/${id}`), read(signal)),
    approval: (id: string, signal: AbortSignal) => apiRequest<ApprovalProgress | null>(url(`/${id}/approval`), read(signal)),
    save: (body: ManpowerInput, id?: string) => apiRequest<ManpowerRequest>(url(id ? `/${id}` : ""), {
      method: id ? "PUT" : "POST", companyId, body,
    }),
    command: (item: ManpowerRequest, action: "submit" | "return" | "cancel", reason?: string) =>
      apiRequest<ManpowerRequest>(url(`/${item.summary.id}/${action}`), { method: "POST", companyId, body: { rowVersion: item.rowVersion, reason } }),
    upload: (item: ManpowerRequest, file: File) => {
      const data = new FormData()
      data.set("file", file)
      data.set("rowVersion", item.rowVersion)
      return apiUpload<ManpowerAttachment>(url(`/${item.summary.id}/attachments`), data, { companyId })
    },
    download: (item: ManpowerRequest, file: ManpowerAttachment) =>
      apiBlobRequest(url(`/${item.summary.id}/attachments/${file.id}`), undefined, companyId),
  }
}
