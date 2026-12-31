import { apiRequest } from "@/services/api-client"

export const attendanceTypes = [
  { value: 1, label: "CTO" }, { value: 2, label: "Change Schedule" }, { value: 3, label: "DTR" },
  { value: 4, label: "Excuse Tardiness" }, { value: 5, label: "Official Business" },
  { value: 6, label: "Remote Work" }, { value: 7, label: "Undertime" }, { value: 8, label: "Rest Day Work" },
]
export type AttendanceApplicant = { id: string; number: string; name: string; departmentId?: string | null }
export type AttendanceOptions = {
  ownEmployeeId?: string | null; localToday: string; employees: AttendanceApplicant[]; enabled: number[]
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
  history: { version: number; action: string; occurredAtUtc: string }[]
  approval?: { levels?: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[] }
}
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
  list: (company: string, mine: boolean, filters: Record<string, string>, signal: AbortSignal) => {
    const query = viewQuery(mine)
    for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value)
    return apiRequest<AttendanceRow[]>(`${root}?${query}`, read(company, signal))
  },
  details: (company: string, id: string, mine: boolean, signal: AbortSignal) =>
    apiRequest<AttendanceView>(`${root}/${id}?${viewQuery(mine)}`, read(company, signal)),
  evidence: (company: string, employee: string, signal: AbortSignal) =>
    apiRequest<AttendanceEvidence[]>(`${root}/evidence?` + new URLSearchParams({ employeeId: employee }), read(company, signal)),
  save: (companyId: string, body: AttendanceInput, id?: string) =>
    apiRequest<AttendanceView>(id ? `${root}/${id}` : root, { companyId, method: id ? "PUT" : "POST", body }),
  submit: (companyId: string, id: string, version: number) =>
    apiRequest<AttendanceView>(`${root}/${id}/submit`, { companyId, method: "POST", body: { version } }),
  cancel: (companyId: string, id: string, version: number, target: 3 | 6 | 7) =>
    apiRequest<void>(`${root}/${id}/cancel`, { companyId, method: "POST", body: { version, target } }),
}
