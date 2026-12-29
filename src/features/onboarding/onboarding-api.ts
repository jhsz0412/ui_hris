import { apiRequest } from "@/services/api-client"

export type Choice = { id: string; name: string }
export const responsibilities = ["Coordinator", "Employee", "Supervisor", "Named employee"]
export const verificationMethods = ["Manual", "Employment contract", "Required employee document", "Employee account", "Acknowledgment"]
export type TemplateTask = {
  name: string
  instructions: string
  responsibility: number
  employeeId: string | null
  dueOffset: number
  mandatory: boolean
  verification: number
  documentTypeId: string | null
}
export type TemplateInput = {
  name: string
  description: string
  departmentId: string | null
  positionId: string | null
  isActive: boolean
  isDefault: boolean
  tasks: TemplateTask[]
}
export type Template = TemplateInput & { id: string; revision: number; rowVersion: string }
export type TemplateOptions = {
  departments: Choice[]
  positions: Choice[]
  assignments: { id: string; departmentId: string }[]
  employees: Choice[]
  documentTypes: Choice[]
}
const root = "/api/onboarding"
export type OnboardingEmployee = { id: string; name: string; startDate: string }
export type OnboardingTask = {
  id: string
  name: string
  instructions: string | null
  responsibility: string
  assignedEmployeeId: string
  assigneeName: string | null
  dueDate: string
  mandatory: boolean
  verification: string
  status: string
  sourceReady: boolean
  overdue: boolean
  dueSoon: boolean
  resolvedByUserId: string | null
  resolvedAtUtc: string | null
  remarks: string | null
}
export type OnboardingRecord = {
  id: string
  employeeId: string
  employeeName: string | null
  coordinatorName: string | null
  offerId: string | null
  startDate: string
  targetDate: string
  templateName: string
  templateRevision: number
  status: string
  rowVersion: string
  totalTasks: number
  completedTasks: number
  waivedTasks: number
  overdueTasks: number
  completedAtUtc: string | null
  completedByUserId: string | null
  tasks: OnboardingTask[]
  history: { taskId: string | null; action: string; actorUserId: string; atUtc: string; remarks: string | null }[]
}
export type InitializationOptions = {
  hires: { employee: OnboardingEmployee; offerId: string; reference: string }[]
  employees: OnboardingEmployee[]
  today: string
}
export type ApplicableTemplate = { id: string; name: string; revision: number; suggested: boolean }
export type InitializationInput = {
  employeeId: string
  offerId: string | null
  templateId: string
  coordinatorId: string
  targetDate: string
}
export type TaskAction = "start" | "complete" | "reassign" | "waive" | "acknowledge"
const employees = root + "/employees"
export type RecordAction = "complete" | "cancel" | "reopen"
export type OnboardingOverview = {
  awaiting: number
  active: number
  completed: number
  pendingTasks: number
  overdueTasks: number
  approaching: { id: string; employeeName: string | null; targetDate: string; pendingTasks: number }[]
}
export const onboardingApi = {
  overview: (companyId: string, signal: AbortSignal) =>
    apiRequest<OnboardingOverview>(employees + "/overview", { companyId, companyIds: [companyId], signal }),
  transition: (companyId: string, id: string, body: { action: RecordAction; remarks: string; rowVersion: string }) =>
    apiRequest<OnboardingRecord>(employees + "/" + id + "/transition", { companyId, method: "POST", body }),
  mine: (companyId: string, signal: AbortSignal) => apiRequest<OnboardingRecord[]>(root + "/mine", {
    companyId, companyIds: [companyId], signal,
  }),
  taskAction: (companyId: string, record: string, task: string, body: {
    action: TaskAction; remarks: string; assignedEmployeeId: string | null; rowVersion: string
  }, self = false) => apiRequest<OnboardingRecord>((self ? root + "/mine" : employees) + "/" + record + "/tasks/" + task, { companyId, method: "POST", body }),
  records: (companyId: string, signal: AbortSignal, employeeId?: string | null) =>
    apiRequest<OnboardingRecord[]>(employees + (employeeId ? "?employeeId=" + encodeURIComponent(employeeId) : ""), {
      companyId, companyIds: [companyId], signal,
    }),
  record: (companyId: string, id: string, signal: AbortSignal) =>
    apiRequest<OnboardingRecord>(employees + "/" + id, { companyId, companyIds: [companyId], signal }),
  initialization: (companyId: string, signal: AbortSignal) =>
    apiRequest<InitializationOptions>(employees + "/options", { companyId, companyIds: [companyId], signal }),
  applicable: (companyId: string, id: string, signal: AbortSignal) =>
    apiRequest<ApplicableTemplate[]>(employees + "/options/" + id + "/templates", { companyId, companyIds: [companyId], signal }),
  initialize: (companyId: string, body: InitializationInput) =>
    apiRequest<OnboardingRecord>(employees, { companyId, method: "POST", body }),
  templates: (companyId: string, signal: AbortSignal) =>
    apiRequest<Template[]>(root + "/templates", { companyId, companyIds: [companyId], signal }),
  templateOptions: (companyId: string, signal: AbortSignal) =>
    apiRequest<TemplateOptions>(root + "/templates/options", { companyId, companyIds: [companyId], signal }),
  saveTemplate: (companyId: string, body: TemplateInput, template?: Template) =>
    apiRequest<Template>(root + "/templates" + (template ? "/" + template.id : ""), {
      method: template ? "PUT" : "POST", companyId, body: { ...body, rowVersion: template?.rowVersion },
    }),
}
