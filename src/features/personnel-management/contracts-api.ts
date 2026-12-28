import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"

export type Contract = {
  id: string; contractNumber: string
  employeeId: string; employeeName: string; employeeNumber: string
  contractTypeId: string; contractTypeName: string; contractTypeCode: string
  startDate: string; endDate: string | null; signedDate: string | null
  probationStartDate: string | null; probationEndDate: string | null
  departmentId: string | null; departmentName?: string | null
  positionId: string | null; positionName?: string | null
  jobTitle: string | null; terms: string | null; remarks: string | null
  notes?: string | null; previousContractId: string | null; isPrimary: boolean
  status: string; kind?: ContractKind; signedByUserId?: string | null; signedAttachmentId?: string | null
  approvalRequestId?: string | null; activatedDate?: string | null; terminationDate?: string | null
  supersededByContractId?: string | null; employmentStatusName?: string | null
  version: number; createdAtUtc: string; updatedAtUtc: string | null; rowVersion: string
}
export type ContractKind = "New" | "Renewal" | "Amendment"
export type ContractInput = {
  kind: ContractKind
  contractNumber: string; employeeId: string; contractTypeId: string; startDate: string
  endDate: string | null; notes: string | null; probationStartDate: string | null
  probationEndDate: string | null; departmentId: string | null; positionId: string | null
  jobTitle: string | null; terms: string | null; remarks: string | null
  previousContractId: string | null; isPrimary: boolean; rowVersion?: string
}
export type ContractOptions = {
  employees: { id: string; employeeNumber: string; name: string }[]
  contractTypes: { id: string; code: string; name: string }[]
  departments: { id: string; name: string }[]; positions: { id: string; name: string }[]
}
export type ContractVersion = { id: string; version: number; snapshotJson: string; recordedAtUtc: string }
export type ContractApproval = { request: { requestId: string; status: number }; submittedAtUtc: string
  completedAtUtc: string | null; deliveryStatus: string; appliedAtUtc: string | null
  levels: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[] }
export type ContractAttachment = { id: string; fileName: string; contentType: string; fileSize: number; uploadedAtUtc: string }
export type ContractFilters = { employeeId?: string; status?: string; expiresFrom?: string; expiresTo?: string }
const root = "/api/personnel/contracts"
const scope = (companyId: string) => ({ companyId, companyIds: [companyId] })
const query = (params: Record<string, string | undefined>) => {
  const values = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => { if (value) values.set(key, value) })
  return values.size ? "?" + values : ""
}
export const contractsApi = {
  list: (companyId: string, filters: ContractFilters = {}, signal?: AbortSignal) =>
    apiRequest<Contract[]>(root + query(filters), { ...scope(companyId), signal }),
  options: (companyId: string, signal?: AbortSignal) =>
    apiRequest<ContractOptions>(root + "/options", { ...scope(companyId), signal }),
  get: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<Contract>(root + "/" + id, { ...scope(companyId), signal }),
  save: (companyId: string, input: ContractInput, id?: string) =>
    apiRequest<Contract>(root + (id ? "/" + id : ""), { method: id ? "PUT" : "POST", companyId,
      body: { ...input, kind: { New: 1, Renewal: 2, Amendment: 3 }[input.kind] } }),
  cancel: (companyId: string, contract: Contract) =>
    apiRequest<void>(root + "/" + contract.id + "/cancel", { method: "POST", companyId, body: { rowVersion: contract.rowVersion } }),
  submit: (companyId: string, contract: Contract) =>
    apiRequest<void>(root + "/" + contract.id + "/submit", { method: "POST", companyId, body: { rowVersion: contract.rowVersion } }),
  confirmSignature: (companyId: string, contract: Contract, signedDate: string, signedAttachmentId: string) =>
    apiRequest<void>(root + "/" + contract.id + "/confirm-signature", { method: "POST", companyId,
      body: { signedDate, signedAttachmentId, rowVersion: contract.rowVersion } }),
  terminate: (companyId: string, contract: Contract, terminationDate: string, reason: string) =>
    apiRequest<void>(root + "/" + contract.id + "/terminate", { method: "POST", companyId,
      body: { terminationDate, reason, rowVersion: contract.rowVersion } }),
  expiring: (companyId: string, withinDays: number, signal?: AbortSignal) =>
    apiRequest<Contract[]>(root + "/expiring" + query({ withinDays: String(withinDays) }), { ...scope(companyId), signal }),
  versions: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<ContractVersion[]>(root + "/" + id + "/versions", { ...scope(companyId), signal }),
  approval: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<ContractApproval | null>(root + "/" + id + "/approval", { ...scope(companyId), signal }),
  attachments: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<ContractAttachment[]>(root + "/" + id + "/attachments", { ...scope(companyId), signal }),
  upload: (companyId: string, contract: Contract, file: File) => {
    const form = new FormData(); form.set("file", file); form.set("rowVersion", contract.rowVersion)
    return apiUpload<ContractAttachment>(root + "/" + contract.id + "/attachments", form, { companyId })
  },
  download: (companyId: string, id: string, attachmentId: string) =>
    apiBlobRequest(root + "/" + id + "/attachments/" + attachmentId + "/download", undefined, companyId),
  deleteAttachment: (companyId: string, contract: Contract, attachmentId: string) =>
    apiRequest<void>(root + "/" + contract.id + "/attachments/" + attachmentId +
      query({ rowVersion: contract.rowVersion }), { method: "DELETE", companyId }),
}
