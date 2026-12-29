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
  tasks: OnboardingTask[]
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
const employees = root + "/employees"
export const onboardingApi = {
  records: (companyId: string, signal: AbortSignal) =>
    apiRequest<OnboardingRecord[]>(employees, { companyId, companyIds: [companyId], signal }),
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
