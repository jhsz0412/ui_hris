import { apiRequest } from "@/services/api-client"

export type Employment = { id: string; name: string; departmentId: string; positionId: string; startDate: string }
export type ClearanceSource = { kind: number; id: string; employeeId: string; name: string; date: string | null; reasonId: string | null; lastWorkingDay: string | null }
export type ClearanceTask = {
  id: string; order: number; name: string; instructions: string | null; responsibility: string; assigneeId: string
  assigneeName: string | null; responsibleDepartmentId: string | null; responsibleDepartmentName: string | null
  dueDate: string; mandatory: boolean; verification: string; category: string; status: string
  requiresSource: boolean; sourceReady: boolean; overdue: boolean; resolvedByUserId: string | null
  resolvedAtUtc: string | null; remarks: string | null
}
export type ClearanceHistory = { taskId: string | null; action: string; actorUserId: string; atUtc: string; remarks: string | null }
export type OffboardingCase = {
  id: string; employeeId: string; employeeName: string | null; reasonId: string; departmentId: string | null; coordinator: string | null
  lastWorkingDay: string; effectiveDate: string; targetDate: string; source: string; sourceId: string | null
  status: string; templateName: string; templateRevision: number; openOnboarding: boolean; rowVersion: string
  tasks: ClearanceTask[]; history: ClearanceHistory[]; totalTasks: number; completedTasks: number; waivedTasks: number; overdueTasks: number
}
export type OffboardingInput = {
  employeeId: string; source: number; sourceId: string | null; reasonId: string; lastWorkingDay: string; effectiveDate: string
  targetDate: string; coordinatorId: string; templateId: string | null; authorization: string | null
}
export type TaskActionKind = "start" | "complete" | "reassign" | "waive" | "reopen"
export type TaskAction = {
  action: TaskActionKind; remarks: string | null; assignedEmployeeId: string | null
  responsibleDepartmentId: string | null; rowVersion: string
}
const root = "/api/offboarding/employees"
const read = (companyId: string, signal: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
export const casesApi = {
  list: (company: string, employee: string | null, signal: AbortSignal) =>
    apiRequest<OffboardingCase[]>(root + (employee ? "?employeeId=" + encodeURIComponent(employee) : ""), read(company, signal)),
  detail: (company: string, id: string, signal: AbortSignal) =>
    apiRequest<OffboardingCase>(root + "/" + id, read(company, signal)),
  options: (company: string, signal: AbortSignal) =>
    apiRequest<{ employees: Employment[]; sources: ClearanceSource[]; reasons: { id: string; name: string }[]; today: string; departments: { id: string; name: string }[] }>(
      root + "/options", read(company, signal)),
  templates: (company: string, employee: string, reason: string, signal: AbortSignal) =>
    apiRequest<{ id: string; name: string; suggested: boolean }[]>(root + "/options/" + employee + "/templates?reasonId=" + reason, read(company, signal)),
  initialize: (companyId: string, body: OffboardingInput) =>
    apiRequest<OffboardingCase>(root, { companyId, method: "POST", body }),
  taskAction: (companyId: string, id: string, taskId: string, body: TaskAction) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/tasks/" + taskId, { companyId, method: "POST", body }),
}
