import { apiRequest } from "@/services/api-client"

export type Employment = { id: string; name: string; departmentId: string; positionId: string; startDate: string }
export type ClearanceSource = { kind: number; id: string; employeeId: string; name: string; date: string | null; reasonId: string | null; lastWorkingDay: string | null }
export type ClearanceTask = {
  id: string; name: string; instructions: string | null; responsibility: string; assigneeId: string
  assigneeName: string | null; dueDate: string; mandatory: boolean; verification: string
}
export type OffboardingCase = {
  id: string; employeeId: string; employeeName: string | null; reasonId: string; departmentId: string | null; coordinator: string | null
  lastWorkingDay: string; effectiveDate: string; targetDate: string; source: string; sourceId: string | null
  status: string; templateName: string; templateRevision: number; openOnboarding: boolean; rowVersion: string; tasks: ClearanceTask[]
}
export type OffboardingInput = {
  employeeId: string; source: number; sourceId: string | null; reasonId: string; lastWorkingDay: string; effectiveDate: string
  targetDate: string; coordinatorId: string; templateId: string | null; authorization: string | null
}
const root = "/api/offboarding/employees"
const read = (companyId: string, signal: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
export const casesApi = {
  list: (company: string, employee: string | null, signal: AbortSignal) =>
    apiRequest<OffboardingCase[]>(root + (employee ? "?employeeId=" + encodeURIComponent(employee) : ""), read(company, signal)),
  detail: (company: string, id: string, signal: AbortSignal) =>
    apiRequest<OffboardingCase>(root + "/" + id, read(company, signal)),
  options: (company: string, signal: AbortSignal) =>
    apiRequest<{ employees: Employment[]; sources: ClearanceSource[]; reasons: { id: string; name: string }[]; today: string }>(
      root + "/options", read(company, signal)),
  templates: (company: string, employee: string, reason: string, signal: AbortSignal) =>
    apiRequest<{ id: string; name: string; suggested: boolean }[]>(root + "/options/" + employee + "/templates?reasonId=" + reason, read(company, signal)),
  initialize: (companyId: string, body: OffboardingInput) =>
    apiRequest<OffboardingCase>(root, { companyId, method: "POST", body }),
}
