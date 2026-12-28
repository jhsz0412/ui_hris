import { apiRequest } from "@/services/api-client"

export type RawAttendanceLog = {
  companyId: string
  sourceSystem: string
  sourceInstance: string
  sourceTransactionId: string
  sourceRecordId: number | null
  employeeId: string | null
  employeeNumber: string | null
  employeeName: string | null
  biometricId: string
  punchTime: string
  punchTimeUtc: string
  sourceTimeZoneId: string
  punchState: string
  verifyType: string | null
  workCode: string | null
  terminalSn: string | null
  terminalAlias: string | null
  areaAlias: string | null
  uploadTime: string | null
  importedAtUtc: string
  isSimulated: boolean
}

export type RawAttendanceEmployeeOption = {
  id: string
  employeeNumber: string
  name: string
  biometricsId: string | null
}

export type RawAttendanceOptions = {
  employees: RawAttendanceEmployeeOption[]
  timeZoneId: string
}

export type RawAttendancePage = {
  items: RawAttendanceLog[]
  total: number
  page: number
  pageSize: number
}

export type RawAttendanceQuery = {
  employeeId?: string
  fromDate?: string
  toDate?: string
  page: number
  pageSize: number
}

const root = "/api/timekeeping/attendance"

export const rawAttendanceRead = (companyId: string, signal?: AbortSignal) =>
  ({ companyId, companyIds: [companyId], signal })

export function toRawAttendanceSearch(query: RawAttendanceQuery): string {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
  })
  if (query.employeeId) params.set("employeeId", query.employeeId)
  if (query.fromDate) params.set("fromDate", query.fromDate)
  if (query.toDate) params.set("toDate", query.toDate)
  return params.toString()
}

export const rawAttendanceApi = {
  list: (companyId: string, query: RawAttendanceQuery, signal?: AbortSignal) =>
    apiRequest<RawAttendancePage>(
      `${root}?${toRawAttendanceSearch(query)}`,
      rawAttendanceRead(companyId, signal),
    ),
  options: (companyId: string, signal?: AbortSignal) =>
    apiRequest<RawAttendanceOptions>(`${root}/options`, rawAttendanceRead(companyId, signal)),
}
