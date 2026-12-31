import { apiRequest } from "@/services/api-client"

export const attendanceTypes = [
  { value: 1, label: "CTO" }, { value: 2, label: "Change Schedule" }, { value: 3, label: "DTR" },
  { value: 4, label: "Excuse Tardiness" }, { value: 5, label: "Official Business" },
  { value: 6, label: "Remote Work" }, { value: 7, label: "Undertime" }, { value: 8, label: "Rest Day Work" },
]
export type AttendanceApplicant = { id: string; number: string; name: string; departmentId?: string | null }
export type AttendanceOptions = {
  ownEmployeeId?: string | null; localToday: string; employees: AttendanceApplicant[]; enabled: number[]
  categories?: Record<string, string[]>
  departments: { id: string; name: string }[]
}
export type AttendanceOverview = {
  pendingCount: number; approvedCount: number; days: { workDate: string; approvedCount: number }[]
}
export type AttendanceRow = {
  id: string; number: string; employeeId: string; departmentId?: string | null; applicationDate: string;
  type: number; from: string; to: string; status: string
}
export type AttendanceEvidence = { documentId: string; versionId: string; name: string }
export type AttendanceInput = {
  type: number; employeeId?: string | null; from: string; to: string; reason: string; remarks?: string
  version?: number; evidence?: Omit<AttendanceEvidence, "name">[]; details?: Record<string, unknown>
}
export type AttendanceView = {
  item: AttendanceRow; version: number; reason: string; remarks?: string | null; routingError?: string | null
  evidence: AttendanceEvidence[]; details?: Record<string, unknown>; submittedSnapshot?: Record<string, unknown>
  history: { version: number; action: string; occurredAtUtc: string; notes?: string | null }[]
  approval?: { levels?: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[] }
}
export type AttendancePunch = { id: string; state: string; time: string; source: string; terminal?: string | null }
export type WorkContext = {
  schedule: { status: number; shiftName?: string | null; startsAt?: string | null; endsAt?: string | null; expectedMinutes: number;
    captureWindow?: { graceEnabled: boolean; graceMinutes: number } | null; schedulingMode?: string | null }
  punches: AttendancePunch[]; timeZone: string
  arrival?: { scheduled: string; punch: AttendancePunch; minutes: number } | null; departure?: AttendancePunch | null
}
export type CorrectionLine = { type: number; originalIds: string[]; timeIn?: string; timeOut?: string; breakStart?: string; breakEnd?: string }
export type CtoAccount = {
  leaveTypeId: string; leaveTypeName: string; periodId: string; from: string; to: string; minutesPerDay?: number | null
  availableDays: number; totalHours?: number | null; reservedHours?: number | null; availableHours?: number | null; canFile: boolean
  transactions: { id: string; postedAtUtc: string; overtimeReference?: string | null; type: string; creditedHours?: number | null
    usedHours?: number | null; remainingHours?: number | null; expiresOn?: string | null; status: string }[]
}

const root = "/api/timekeeping/applications"
const read = (companyId: string, signal?: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
const viewQuery = (mine: boolean) => new URLSearchParams({ mine: String(mine) })

export const attendanceApplications = {
  cto: (company: string, signal: AbortSignal) => apiRequest<CtoAccount[]>(`${root}/cto`, read(company, signal)),
  options: (company: string, mine: boolean, signal: AbortSignal) =>
    apiRequest<AttendanceOptions>(`${root}/options?${viewQuery(mine)}`, read(company, signal)),
  overview: (company: string, filters: Record<string, string>, signal: AbortSignal) => {
    const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
    return apiRequest<AttendanceOverview>(`${root}/overview?${query}`, read(company, signal))
  },
  list: (company: string, mine: boolean, filters: Record<string, string>, signal: AbortSignal) => {
    const query = viewQuery(mine)
    for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value)
    return apiRequest<AttendanceRow[]>(`${root}?${query}`, read(company, signal))
  },
  details: (company: string, id: string, mine: boolean, signal: AbortSignal) =>
    apiRequest<AttendanceView>(`${root}/${id}?${viewQuery(mine)}`, read(company, signal)),
  employeeHistory: (company: string, employee: string, signal: AbortSignal) =>
    apiRequest<{ outstandingCount: number; applications: AttendanceRow[] }>(`${root}/employees/${employee}`, read(company, signal)),
  evidence: (company: string, employee: string, signal: AbortSignal) =>
    apiRequest<AttendanceEvidence[]>(`${root}/evidence?` + new URLSearchParams({ employeeId: employee }), read(company, signal)),
  context: (company: string, employee: string, workDate: string, signal: AbortSignal) =>
    apiRequest<WorkContext>(`${root}/work-context?` + new URLSearchParams({ employeeId: employee, workDate }), read(company, signal)),
  preview: (companyId: string, body: AttendanceInput) =>
    apiRequest<Record<string, unknown>>(`${root}/preview`, { companyId, method: "POST", body }),
  save: (companyId: string, body: AttendanceInput, id?: string) =>
    apiRequest<AttendanceView>(id ? `${root}/${id}` : root, { companyId, method: id ? "PUT" : "POST", body }),
  submit: (companyId: string, id: string, version: number) =>
    apiRequest<AttendanceView>(`${root}/${id}/submit`, { companyId, method: "POST", body: { version } }),
  cancel: (companyId: string, id: string, version: number, target: 3 | 6 | 7, reason?: string) =>
    apiRequest<void>(`${root}/${id}/cancel`, { companyId, method: "POST", body: { version, target, reason } }),
}

export function readOffsiteInput(form: FormData) {
  const value = (key: string) => String(form.get(key) ?? "")
  const time = (key: string) => value(key) ? `${value(key).slice(0, 5)}:00` : null
  return {
    portion: Number(value("portion")), category: value("category"), location: value("location"),
    organization: value("organization"), purpose: value("purpose"), activities: value("activities"),
    contact: value("contact"), phone: value("phone"), fromTime: time("fromTime"), toTime: time("toTime"),
    startDayOffset: Number(value("startDayOffset")), endDayOffset: Number(value("endDayOffset")),
  }
}

export function readRemoteInput(form: FormData) {
  const value = (key: string) => String(form.get(key) ?? "")
  const time = (key: string) => value(key) ? `${value(key).slice(0, 5)}:00` : null
  return {
    ...readOffsiteInput(form),
    breakStart: time("breakStart"), breakEnd: time("breakEnd"),
    breakStartDayOffset: Number(value("breakStartDayOffset")), breakEndDayOffset: Number(value("breakEndDayOffset")),
  }
}

export function readRestDayInput(form: FormData) {
  const { fromTime, toTime, endDayOffset, activities } = readOffsiteInput(form)
  return { fromTime, toTime, endDayOffset, activities,
    breakMinutes: Number(form.get("breakMinutes")), requiresOvertime: form.has("requiresOvertime") }
}
