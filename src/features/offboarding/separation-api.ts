import { apiRequest } from "@/services/api-client"

export type SeparationReferences = {
  contractId: string | null; disciplinaryActionId: string | null; documentId: string | null; documentVersionId: string | null
}
export type SeparationInput = {
  employeeId: string; reasonId: string; reason: string; confidentialRemarks: string | null; lastWorkingDay: string
  effectiveDate: string; references: SeparationReferences; rowVersion: string | null
}
export type SeparationRequest = Omit<SeparationInput, "references"> & {
  id: string; employeeName: string | null; requested: string; employeeInitiated: boolean; status: string; dulyAuthorized: boolean
  approvalId: string | null; rowVersion: string; references: SeparationReferences | null
  history: { id: string; action: string; atUtc: string; remarks: string | null }[]
}
type Choice = { id: string; name: string }
type SourceOptions = { contracts: Choice[]; disciplinaryActions: Choice[]; documents: { id: string; versionId: string; name: string }[] }
type ApprovalProgress = {
  levels: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[]
}
const route = (self: boolean) => "/api/offboarding/requests" + (self ? "/mine" : "")
const read = (companyId: string, signal: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
export const separationApi = {
  list: (company: string, self: boolean, signal: AbortSignal) =>
    apiRequest<SeparationRequest[]>(route(self), read(company, signal)),
  detail: (company: string, id: string, self: boolean, signal: AbortSignal) =>
    apiRequest<SeparationRequest>(route(self) + "/" + id, read(company, signal)),
  options: (company: string, self: boolean, signal: AbortSignal) =>
    apiRequest<{ employees: Choice[]; reasons: Choice[]; today: string; noticeDays: Record<string, number> }>(route(self) + "/options", read(company, signal)),
  sources: (company: string, employee: string, self: boolean, signal: AbortSignal) =>
    apiRequest<SourceOptions>(route(self) + (self ? "/sources" : "/options/" + employee + "/sources"), read(company, signal)),
  progress: (company: string, id: string, self: boolean, signal: AbortSignal) =>
    apiRequest<ApprovalProgress | null>(route(self) + "/" + id + "/approval", read(company, signal)),
  save: (companyId: string, self: boolean, body: SeparationInput, id?: string) =>
    apiRequest<SeparationRequest>(route(self) + (id ? "/" + id : ""), { companyId, method: id ? "PUT" : "POST", body }),
  command: (companyId: string, id: string, self: boolean, action: string, remarks: string | null, rowVersion: string) =>
    apiRequest<SeparationRequest>(route(self) + "/" + id + "/commands", { companyId, method: "POST", body: { action, remarks, rowVersion } }),
}
