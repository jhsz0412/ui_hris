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
export type OffboardingObligation = {
  id: string; kind: string; referenceKey: string; taskId: string | null; description: string; status: string
  createdByUserId: string; createdAtUtc: string; resolvedByUserId: string | null; resolvedAtUtc: string | null
  remarks: string | null; rowVersion: string
}
export type FinalPayHandoff = {
  status: string; reference: string | null; notes: string | null; updatedByUserId: string | null
  updatedAtUtc: string | null; ready: boolean
}
export type ExitInterview = {
  id: string; interviewDate: string | null; interviewer: string | null; reason: string | null
  whatWentWell: string | null; whatCouldImprove: string | null; suggestions: string | null
  overallRating: number | null; managementRating: number | null; workEnvironmentRating: number | null
  comments: string | null; hrNotes: string | null; hasHrNotes: boolean; status: string
  submittedByUserId: string | null; submittedAtUtc: string | null; reviewedByUserId: string | null
  reviewedAtUtc: string | null; closedByUserId: string | null; closedAtUtc: string | null; rowVersion: string
}
export type ExitInterviewInput = {
  action: string; interviewDate: string | null; interviewer: string | null; reason: string | null
  whatWentWell: string | null; whatCouldImprove: string | null; suggestions: string | null
  overallRating: number | null; managementRating: number | null; workEnvironmentRating: number | null
  comments: string | null; hrNotes: string | null; rowVersion: string | null
}
export type OffboardingCase = {
  id: string; employeeId: string; employeeName: string | null; reasonId: string; departmentId: string | null; coordinator: string | null
  lastWorkingDay: string; effectiveDate: string; targetDate: string; source: string; sourceId: string | null
  status: string; templateName: string; templateRevision: number; openOnboarding: boolean; rowVersion: string
  tasks: ClearanceTask[]; history: ClearanceHistory[]; totalTasks: number; completedTasks: number; waivedTasks: number; overdueTasks: number
  exitInterview: ExitInterview | null
  reviewedByUserId: string | null; reviewedAtUtc: string | null; reviewRemarks: string | null
  executionReference: string | null; executedByUserId: string | null; executedAtUtc: string | null
  executionStartedAtUtc: string | null; executionAttempts: number; executionLastError: string | null; executionDue: boolean
  contractsCompleted: boolean; leaveCompleted: boolean; schedulingCompleted: boolean
  separationCompleted: boolean; accessCompleted: boolean
  closedByUserId: string | null; closedAtUtc: string | null; closureRemarks: string | null
  cancelledAtUtc: string | null; cancelReason: string | null; finalPay: FinalPayHandoff
  obligations: OffboardingObligation[]; openObligations: number; canClose: boolean
}
export type OffboardingInput = {
  employeeId: string; source: number; sourceId: string | null; reasonId: string; lastWorkingDay: string; effectiveDate: string
  targetDate: string; coordinatorId: string; templateId: string | null; authorization: string | null
}
export type TaskActionKind = "start" | "complete" | "acknowledge" | "reassign" | "waive" | "reopen"
export type TaskAction = {
  action: TaskActionKind; remarks: string | null; assignedEmployeeId: string | null
  responsibleDepartmentId: string | null; rowVersion: string
}
export type ReviewAction = { action: "approve" | "reopen"; remarks: string | null; rowVersion: string }
export type CancelAction = { reason: string; rowVersion: string }
export type FinalPayAction = { status: "Requested" | "Completed" | "NotApplicable"; reference: string | null; notes: string | null; rowVersion: string }
export type ObligationAction = { action: "resolve" | "waive" | "reopen"; remarks: string | null; rowVersion: string }
export type ClosureAction = { remarks: string | null; rowVersion: string }
export type OffboardingCount = { label: string; count: number }
export type OffboardingOverviewItem = {
  source: "Case" | "Request"; id: string; employeeName: string; effectiveDate: string; status: string; pendingTasks: number
}
export type OffboardingOverview = {
  pendingRequests: number; upcomingSeparations: number; activeCases: number; pendingTasks: number; overdueTasks: number
  completedClearances: number; executedSeparations: number; unresolvedFollowUps: number
  upcoming: OffboardingOverviewItem[]; byType: OffboardingCount[]; byDepartment: OffboardingCount[]; byPeriod: OffboardingCount[]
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
  exitInterview: (companyId: string, id: string, body: ExitInterviewInput) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/exit-interview", { companyId, method: "POST", body }),
  due: (company: string, signal: AbortSignal) =>
    apiRequest<OffboardingCase[]>(root + "/due", read(company, signal)),
  overview: (company: string, signal: AbortSignal) =>
    apiRequest<OffboardingOverview>(root + "/overview", read(company, signal)),
  review: (company: string, id: string, body: ReviewAction) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/review", { companyId: company, method: "POST", body }),
  cancel: (company: string, id: string, body: CancelAction) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/cancel", { companyId: company, method: "POST", body }),
  execute: (company: string, id: string, rowVersion: string) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/execute", { companyId: company, method: "POST", body: { rowVersion } }),
  finalPay: (company: string, id: string, body: FinalPayAction) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/final-pay", { companyId: company, method: "POST", body }),
  obligation: (company: string, id: string, obligationId: string, body: ObligationAction) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/obligations/" + obligationId, { companyId: company, method: "POST", body }),
  close: (company: string, id: string, body: ClosureAction) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/close", { companyId: company, method: "POST", body }),
}
