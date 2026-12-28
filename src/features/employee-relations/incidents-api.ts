import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"

export type IncidentStatus = "Draft" | "Submitted" | "UnderReview" | "Accepted" | "Dismissed" | "ConvertedToCase"

export type IncidentParticipant = {
  id: string
  employeeId: string
  role: string
  remarks: string | null
}

export type IncidentWitness = {
  id: string
  employeeId: string | null
  name: string
  contactDetails: string | null
  remarks: string | null
}

export type IncidentAttachment = {
  id: string
  fileName: string
  contentType: string
  fileSize: number
  uploadedAtUtc: string
}

export type IncidentReport = {
  id: string
  reportNumber: string
  reporterEmployeeId: string
  incidentTypeId: string | null
  incidentAtUtc: string
  location: string
  description: string
  allegedViolations: string | null
  evidenceRemarks: string | null
  remarks: string | null
  status: IncidentStatus
  assessmentRemarks: string | null
  dismissalReason: string | null
  convertedCaseId: string | null
  submittedAtUtc: string | null
  assessedAtUtc: string | null
  completedAtUtc: string | null
  createdAtUtc: string
  updatedAtUtc: string | null
  rowVersion: string
  participants: IncidentParticipant[]
  witnesses: IncidentWitness[]
  attachments: IncidentAttachment[]
}

export type IncidentInput = {
  reportNumber: string
  reporterEmployeeId: string
  incidentTypeId: string | null
  incidentAtUtc: string
  location: string
  description: string
  allegedViolations: string | null
  evidenceRemarks: string | null
  remarks: string | null
  participants: { employeeId: string; role: string; remarks: string | null }[]
  witnesses: { employeeId: string | null; name: string; contactDetails: string | null; remarks: string | null }[]
  rowVersion?: string
}

const root = "/api/employee-relations/incidents"

export const incidentsApi = {
  list: (companyId: string, status: IncidentStatus | undefined, signal?: AbortSignal) =>
    apiRequest<IncidentReport[]>(root + (status ? `?status=${status}` : ""), { signal, companyId, companyIds: [companyId] }),
  get: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<IncidentReport>(`${root}/${id}`, { signal, companyId, companyIds: [companyId] }),
  save: (companyId: string, input: IncidentInput, id?: string) =>
    apiRequest<IncidentReport>(id ? `${root}/${id}` : root,
      { method: id ? "PUT" : "POST", body: input, companyId }),
  submit: (companyId: string, id: string, rowVersion: string) =>
    apiRequest<IncidentReport>(`${root}/${id}/submit`,
      { method: "POST", body: { rowVersion }, companyId }),
  assess: (companyId: string, id: string, status: IncidentStatus, assessmentRemarks: string | null,
    dismissalReason: string | null, rowVersion: string) =>
    apiRequest<IncidentReport>(`${root}/${id}/assess`,
      { method: "POST", body: { status, assessmentRemarks, dismissalReason, rowVersion }, companyId }),
  upload: (companyId: string, id: string, file: File, rowVersion: string) => {
    const form = new FormData()
    form.append("file", file)
    form.append("rowVersion", rowVersion)
    return apiUpload<IncidentAttachment>(`${root}/${id}/attachments`, form, { companyId })
  },
  download: (companyId: string, id: string, attachmentId: string) =>
    apiBlobRequest(`${root}/${id}/attachments/${attachmentId}/download`, undefined, companyId),
  remove: (companyId: string, id: string, attachmentId: string, rowVersion: string) =>
    apiRequest<void>(`${root}/${id}/attachments/${attachmentId}?rowVersion=${encodeURIComponent(rowVersion)}`,
      { method: "DELETE", companyId }),
}
