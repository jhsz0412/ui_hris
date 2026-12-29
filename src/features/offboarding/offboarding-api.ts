import { apiRequest } from "@/services/api-client"

export type Choice = { id: string; name: string }
export const responsibilities = ["Coordinator", "Employee", "Supervisor", "Named employee"]
export const verificationMethods = ["Manual", "Contract closed", "Required employee document", "Account access reviewed", "Acknowledgment", "Leave review", "Scheduling review"]
export const clearanceCategories = ["Other", "HR documentation", "Department turnover", "IT equipment and access", "Administration property", "Finance obligations", "Leave and attendance", "Employee acknowledgments"]
export type TemplateTask = {
  name: string
  instructions: string
  responsibility: number
  employeeId: string | null
  dueOffset: number
  mandatory: boolean
  verification: number
  documentTypeId: string | null
  responsibleDepartmentId: string | null
  category: number
}
export type TemplateInput = {
  name: string
  description: string
  separationReasonId: string | null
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
  separationReasons: Choice[]
}
const root = "/api/offboarding"
export const offboardingApi = {
  templates: (companyId: string, signal: AbortSignal) =>
    apiRequest<Template[]>(root + "/templates", { companyId, companyIds: [companyId], signal }),
  templateOptions: (companyId: string, signal: AbortSignal) =>
    apiRequest<TemplateOptions>(root + "/templates/options", { companyId, companyIds: [companyId], signal }),
  saveTemplate: (companyId: string, body: TemplateInput, template?: Template) =>
    apiRequest<Template>(root + "/templates" + (template ? "/" + template.id : ""), {
      method: template ? "PUT" : "POST", companyId, body: { ...body, rowVersion: template?.rowVersion },
    }),
}
