import { apiRequest } from "@/services/api-client"

const root = "/api/approvals/workflows"

export const modes = { 1: "Sequential", 2: "Parallel" } as const
export const coverageModes = { 1: "Selected employees", 2: "Departments", 3: "All eligible employees" } as const
export const completionRules = { 1: "Any One", 2: "All Required" } as const

export type DirectoryOption = { id: string; code: string; name: string }
export type TypeOption = { code: string; name: string; isEnabled: boolean; isConsumerAvailable: boolean }
export type WorkflowOptions = {
  applicationTypes: TypeOption[]
  employees: DirectoryOption[]
  departments: DirectoryOption[]
  businessDate: string
}
export type Workflow = {
  id: string
  applicationTypeCode: string
  code: string
  name: string
  version: number
  approvalMode: keyof typeof modes
  coverageMode: keyof typeof coverageModes
  isActive: boolean
  effectiveFrom: string
  effectiveTo: string | null
}
export type WorkflowLevel = {
  levelNumber: number
  name: string
  completionRule: keyof typeof completionRules
  allowSelfApproval: boolean
  approverEmployeeIds: string[]
}
export type WorkflowDetails = {
  workflow: Workflow
  coverageIds: string[]
  maximumLevels: number
  levels: WorkflowLevel[]
  rowVersion: string
}
export type WorkflowPayload = Omit<Workflow, "id" | "version" | "isActive"> &
  Pick<WorkflowDetails, "levels" | "coverageIds" | "maximumLevels"> & { rowVersion?: string }

export type RoutePreview = {
  workflow: Workflow
  workflowRevisionId: string
  businessDate: string
  applicant: DirectoryOption
  levels: (Omit<WorkflowLevel, "approverEmployeeIds"> & { approvers: DirectoryOption[] })[]
}

export const workflowReadScope = (companyId?: string) => companyId ? { companyId, companyIds: [companyId] } : {}

export const workflowsApi = {
  list: (signal?: AbortSignal, companyId?: string) => apiRequest<Workflow[]>(root, { signal, ...workflowReadScope(companyId) }),
  details: (id: string, signal?: AbortSignal, companyId?: string) =>
    apiRequest<WorkflowDetails>(root + "/" + id, { signal, ...workflowReadScope(companyId) }),
  options: (signal?: AbortSignal, companyId?: string) =>
    apiRequest<WorkflowOptions>(root + "/options", { signal, ...workflowReadScope(companyId) }),
  save: (payload: WorkflowPayload, id?: string, companyId?: string) => apiRequest<WorkflowDetails>(id ? root + "/" + id : root,
    { method: id ? "PUT" : "POST", body: payload, companyId }),
  setStatus: (id: string, isActive: boolean, rowVersion: string, companyId?: string) =>
    apiRequest<WorkflowDetails>(root + "/" + id + "/status", { method: "PUT", body: { isActive, rowVersion }, companyId }),
  archive: (id: string, rowVersion: string, companyId?: string) =>
    apiRequest<void>(root + "/" + id + "?" + new URLSearchParams({ rowVersion }).toString(), { method: "DELETE", companyId }),
  preview: (applicationTypeCode: string, applicantEmployeeId: string, businessDate: string, companyId?: string) =>
    apiRequest<RoutePreview>(root + "/route-preview?" + new URLSearchParams({
      applicationTypeCode, applicantEmployeeId, ...(businessDate ? { businessDate } : {}),
    }).toString(), workflowReadScope(companyId)),
}
