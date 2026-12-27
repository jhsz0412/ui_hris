import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"
import { leaveReadScope } from "./leave-api"

const root = "/api/leave/applications"

export type DayPortion = 1 | 3 | 4
export const dayPortionLabel: Record<DayPortion, string> = { 1: "Full day", 3: "Morning", 4: "Afternoon" }
type Selection = { date: string; portion: DayPortion }
type Day = Selection & { days: number }
export type ApplicationOptions = {
  employeeId: string | null; localToday: string
  leaveTypes: { id: string; name: string; requiresAttachment: boolean; requiresBalance: boolean }[]
  employees: { id: string; name: string; employeeNumber: string }[]
}
export type DraftInput = {
  employeeId: string | null; leaveTypeId: string; startDate: string; endDate: string
  days: Selection[] | null; reason: string; rowVersion?: string; applicationId?: string
}
export type Application = {
  id: string; employeeId: string; leaveTypeId: string; leaveTypeName: string
  startDate: string; endDate: string; totalDays: number; status: string
}
export type Attachment = { id: string; fileName: string; contentType: string; length: number }
export type ApplicationDetails = {
  application: Application; periodId: string; reason: string; hasExplicitDays: boolean
  days: Day[]; rowVersion: string; attachments: Attachment[]; submissionError?: string | null
}
export type ApprovalProgress = {
  requestId: string; status: string; deliveryStatus: string
  levels: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[]
}
export type Preview = { periodId: string; periodName: string; totalDays: number; days: Day[]; requiresAttachment: boolean }
const versionQuery = (rowVersion: string) => "?" + new URLSearchParams({ rowVersion })

export const applicationsApi = {
  options: (company: string, signal: AbortSignal) =>
    apiRequest<ApplicationOptions>(root + "/options", { ...leaveReadScope(company), signal }),
  list: (company: string, offset: number, signal: AbortSignal) =>
    apiRequest<Application[]>(root + `?offset=${offset}`, { ...leaveReadScope(company), signal }),
  details: (company: string, id: string, signal: AbortSignal) =>
    apiRequest<ApplicationDetails>(`${root}/${id}`, { ...leaveReadScope(company), signal }),
  preview: (companyId: string, body: DraftInput) =>
    apiRequest<Preview>(root + "/preview", { companyId, method: "POST", body }),
  save: (companyId: string, body: DraftInput, id?: string) =>
    apiRequest<ApplicationDetails>(id ? `${root}/${id}` : root, { companyId, method: id ? "PUT" : "POST", body }),
  submit: (companyId: string, id: string, rowVersion: string) =>
    apiRequest<ApplicationDetails>(`${root}/${id}/submit`, { companyId, method: "POST", body: { rowVersion } }),
  progress: async (company: string, id: string, signal: AbortSignal) =>
    (await apiRequest<ApprovalProgress | undefined>(`${root}/${id}/approval`, { ...leaveReadScope(company), signal })) ?? null,
  discard: (companyId: string, id: string, rowVersion: string) =>
    apiRequest<void>(`${root}/${id}${versionQuery(rowVersion)}`, { companyId, method: "DELETE" }),
  upload: (companyId: string, id: string, rowVersion: string, file: File) => {
    const form = new FormData()
    form.append("file", file)
    form.append("rowVersion", rowVersion)
    return apiUpload<ApplicationDetails>(`${root}/${id}/attachments`, form, { companyId })
  },
  download: (company: string, id: string, file: Attachment) =>
    apiBlobRequest(`${root}/${id}/attachments/${file.id}`, undefined, company),
  removeFile: (companyId: string, id: string, fileId: string, rowVersion: string) =>
    apiRequest<ApplicationDetails>(`${root}/${id}/attachments/${fileId}${versionQuery(rowVersion)}`, { companyId, method: "DELETE" }),
}
