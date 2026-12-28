import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"

export type MovementChange = {
  id: string
  attributeCode: string
  previousValueId: string | null
  previousValueText: string | null
  previousDisplay: string | null
  newValueId: string | null
  newValueText: string | null
  newDisplay: string | null
}

export type EmployeeMovement = {
  id: string
  movementNumber: string
  companyId: string
  companyName: string
  targetCompanyId: string
  targetCompanyName: string
  isCrossCompany: boolean
  employeeId: string
  personId: string
  employeeName: string
  employeeNumber: string
  movementTypeId: string
  movementTypeCode: string
  movementTypeName: string
  effectiveDate: string
  endDate: string | null
  reason: string | null
  remarks: string | null
  status: string
  version: number
  approvalRequestId: string | null
  executedDate: string | null
  executedAtUtc: string | null
  destinationEmployeeId: string | null
  destinationSetupRequired: boolean
  destinationSetupNotes: string | null
  failureReason: string | null
  createdAtUtc: string
  updatedAtUtc: string | null
  rowVersion: string
  changes: MovementChange[]
}

export type MovementEmployeeSnapshot = {
  id: string
  personId: string
  employeeNumber: string
  name: string
  isArchived: boolean
  companyId: string
  companyName: string
  departmentId: string
  departmentName: string
  positionId: string
  positionName: string
  employmentTypeId: string
  employmentTypeName: string
  employmentStatusId: string
  employmentStatusName: string
  reportsToEmployeeId: string | null
  reportsToEmployeeName: string | null
  workLocationId: string | null
  workLocationName: string | null
  currentEmploymentStartDate: string
  regularizationDate: string | null
}

export type MovementOptions = {
  employees: MovementEmployeeSnapshot[]
  movementTypes: { id: string; code: string; name: string }[]
  targetCompanies: { id: string; code: string; name: string }[]
  targetCompanyId: string
  departments: { id: string; name: string }[]
  positions: { id: string; name: string }[]
  employmentTypes: { id: string; name: string }[]
  employmentStatuses: { id: string; name: string }[]
  workLocations: { id: string; name: string }[]
  supervisors: { id: string; employeeNumber: string; name: string }[]
}

export type MovementInput = {
  movementNumber: string
  employeeId: string
  movementTypeId: string
  targetCompanyId: string | null
  effectiveDate: string
  endDate: string | null
  reason: string | null
  remarks: string | null
  targetDepartmentId: string | null
  targetPositionId: string | null
  targetEmploymentTypeId: string | null
  targetEmploymentStatusId: string | null
  targetReportsToEmployeeId: string | null
  targetWorkLocationId: string | null
  targetRegularizationDate: string | null
  rowVersion?: string
}

export type MovementFilters = {
  employeeId?: string
  movementTypeId?: string
  status?: string
  targetCompanyId?: string
  effectiveFrom?: string
  effectiveTo?: string
}

export type MovementApproval = {
  request: { requestId: string; status: number }
  submittedAtUtc: string
  completedAtUtc: string | null
  deliveryStatus: string
  appliedAtUtc: string | null
  levels: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[]
}
export type MovementAttachment = {
  id: string
  fileName: string
  contentType: string
  fileSize: number
  uploadedAtUtc: string
}

const root = "/api/personnel/movements"
const scope = (companyId: string) => ({ companyId, companyIds: [companyId] })
const query = (params: Record<string, string | undefined>) => {
  const values = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => { if (value) values.set(key, value) })
  return values.size ? "?" + values : ""
}

export const movementsApi = {
  list: (companyId: string, filters: MovementFilters = {}, signal?: AbortSignal) =>
    apiRequest<EmployeeMovement[]>(root + query(filters), { ...scope(companyId), signal }),
  options: (companyId: string, targetCompanyId?: string, signal?: AbortSignal) =>
    apiRequest<MovementOptions>(root + "/options" + query({ targetCompanyId }), { ...scope(companyId), signal }),
  get: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<EmployeeMovement>(root + "/" + id, { ...scope(companyId), signal }),
  save: (companyId: string, input: MovementInput, id?: string) =>
    apiRequest<EmployeeMovement>(root + (id ? "/" + id : ""), { method: id ? "PUT" : "POST", companyId, body: input }),
  cancel: (companyId: string, movement: EmployeeMovement) =>
    apiRequest<void>(root + "/" + movement.id + "/cancel", { method: "POST", companyId, body: { rowVersion: movement.rowVersion } }),
  submit: (companyId: string, movement: EmployeeMovement) =>
    apiRequest<EmployeeMovement>(root + "/" + movement.id + "/submit", { method: "POST", companyId, body: { rowVersion: movement.rowVersion } }),
  retryExecution: (companyId: string, movement: EmployeeMovement) =>
    apiRequest<EmployeeMovement>(root + "/" + movement.id + "/retry-execution", { method: "POST", companyId, body: { rowVersion: movement.rowVersion } }),
  approval: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<MovementApproval | null>(root + "/" + id + "/approval", { ...scope(companyId), signal }),
  attachments: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<MovementAttachment[]>(root + "/" + id + "/attachments", { ...scope(companyId), signal }),
  uploadAttachment: (companyId: string, movement: EmployeeMovement, file: File, onProgress?: (value: number) => void) => {
    const form = new FormData()
    form.append("file", file)
    form.append("rowVersion", movement.rowVersion)
    return apiUpload<MovementAttachment>(root + "/" + movement.id + "/attachments", form, { companyId, onProgress })
  },
  downloadAttachment: (companyId: string, id: string, attachmentId: string) =>
    apiBlobRequest(root + "/" + id + "/attachments/" + attachmentId + "/download", undefined, companyId),
  removeAttachment: (companyId: string, movement: EmployeeMovement, attachmentId: string) =>
    apiRequest<void>(root + "/" + movement.id + "/attachments/" + attachmentId + query({ rowVersion: movement.rowVersion }), {
      method: "DELETE",
      companyId,
    }),
}
