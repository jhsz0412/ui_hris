import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"
import { leaveReadScope, type LeavePolicySettings } from "./leave-api"

const root = "/api/leave/applications"

export type DayPortion = 1 | 3 | 4 | 5
export const dayPortionLabel: Record<DayPortion, string> = { 1: "Full day", 3: "First half", 4: "Second half", 5: "Hourly" }
type Selection = { date: string; portion: DayPortion; startsAtLocal?: string | null; endsAtLocal?: string | null }
export type Day = Selection & { days: number; calendarTimeZoneId?: string | null;
  coveredIntervals?: { start: string; end: string }[] | null; coveredMinutes?: number | null }
export type ApplicationOptions = {
  employeeId: string | null; localToday: string
  leaveTypes: { id: string; name: string; requiresAttachment: boolean; requiresBalance: boolean
    allowFullDay?: boolean; allowHalfDay?: boolean; allowHourly?: boolean }[]
  employees: { id: string; name: string; employeeNumber: string }[]
  applicablePolicies?: {
    id: string; name: string; description?: string | null; isPaid: boolean; requiresBalance: boolean; requiresAttachment: boolean
    minimumNoticeDays: number; maximumDaysPerRequest?: number | null; settings: LeavePolicySettings
  }[]
}
export type DraftInput = {
  employeeId: string | null; leaveTypeId: string; startDate: string; endDate: string
  days: Selection[] | null; reason: string; rowVersion?: string; applicationId?: string; selectionGuide?: boolean; ctoOnly?: boolean
}
export type Application = {
  id: string; employeeId: string; leaveTypeId: string; leaveTypeName: string
  startDate: string; endDate: string; totalDays: number; status: string
}
export type Attachment = { id: string; fileName: string; contentType: string; length: number }
export type HistoryItem = { sequence: number; kind: string; status: string; occurredAtUtc: string; reason?: string | null }
export type ApplicationDetails = {
  application: Application; periodId: string; reason: string; hasExplicitDays: boolean
  days: Day[]; rowVersion: string; attachments: Attachment[]; submissionError?: string | null
  originalApplicationId?: string | null; history?: HistoryItem[]; isApplicant?: boolean; ctoOnly?: boolean
}
export type ApprovalProgress = {
  requestId: string; status: string; deliveryStatus: string
  levels: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[]
}
export type Preview = { periodId: string; periodName: string; totalDays: number; days: Day[]; requiresAttachment: boolean
  availableDays?: number | null; selectionGuide?: boolean }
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
  cancel: (companyId: string, id: string) =>
    apiRequest<ApplicationDetails>(`${root}/${id}/cancel`, { companyId, method: "POST" }),
  copy: (companyId: string, id: string, body: DraftInput) =>
    apiRequest<ApplicationDetails>(`${root}/${id}/copy`, { companyId, method: "POST", body }),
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

type AdministrationRow = { application: Application; employeeName: string; employeeNumber: string }
type AdministrationDetails = {
  item: AdministrationRow; history: HistoryItem[]; approval?: ApprovalProgress | null
  privateDetails?: ApplicationDetails | null; canCancel: boolean; rowVersion: string; days: Day[]
}
type AdministrationOptions = Pick<ApplicationOptions, "employees" | "leaveTypes"> & {
  departments?: { id: string; name: string }[]; localToday?: string
}
type LeaveOverview = {
  applications: { pending: number; approved: number; upcoming: number }
  balances?: { availableDays: number; usedDays: number; utilizationPercent: number; expiringDays: number; expiringThrough: string } | null
}
type CalendarRow = { employeeId: string; employeeName: string; workDate: string; days: number }
const administration = "/api/leave/administration"

export const leaveAdministrationApi = {
  list: (company: string, filters: Record<string, string>, offset: number, signal: AbortSignal) => {
    const query = new URLSearchParams({ offset: String(offset) })
    for (const [name, value] of Object.entries(filters)) if (value) query.set(name, value)
    return apiRequest<AdministrationRow[]>(`${administration}?${query}`, { ...leaveReadScope(company), signal })
  },
  options: (company: string, signal: AbortSignal) =>
    apiRequest<AdministrationOptions>(`${administration}/options`, { ...leaveReadScope(company), signal }),
  overview: (company: string, department: string, signal: AbortSignal) =>
    apiRequest<LeaveOverview>(`${administration}/overview?` + new URLSearchParams(department ? { departmentId: department } : {}),
      { ...leaveReadScope(company), signal }),
  calendar: (company: string, department: string, from: string, to: string, signal: AbortSignal) =>
    apiRequest<CalendarRow[]>(`${administration}/calendar?` + new URLSearchParams({ from, to, ...(department ? { departmentId: department } : {}) }),
      { ...leaveReadScope(company), signal }),
  details: (company: string, id: string, signal: AbortSignal) =>
    apiRequest<AdministrationDetails>(`${administration}/${id}`, { ...leaveReadScope(company), signal }),
  cancel: (companyId: string, id: string, rowVersion: string, reason: string) =>
    apiRequest<void>(`${administration}/${id}/cancel-approved`, { companyId, method: "POST", body: { rowVersion, reason } }),
  download: (company: string, id: string, file: Attachment) =>
    apiBlobRequest(`${administration}/${id}/attachments/${file.id}`, undefined, company),
}

export function saveLeaveAttachment(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
