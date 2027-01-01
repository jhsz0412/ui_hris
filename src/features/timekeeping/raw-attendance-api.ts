import { apiRequest } from "@/services/api-client"

export type RawAttendanceLog = {
  companyId: string
  companyName: string
  sourceSystem: string
  sourceInstance: string
  sourceTransactionId: string
  sourceRecordId: number | null
  employeeId: string | null
  employeeNumber: string | null
  employeeName: string | null
  departmentName: string | null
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
  departmentId: string | null
}

export type RawAttendanceOptions = {
  employees: RawAttendanceEmployeeOption[]
  timeZoneId: string
  companyName: string
  departments: { id: string; name: string }[]
  devices: { id: string; name: string }[]
}

export type RawAttendancePage = {
  items: RawAttendanceLog[]
  total: number
  page: number
  pageSize: number
  summary: { timeIn: number; timeOut: number; unmatched: number }
}

export type RawAttendanceQuery = {
  employeeId?: string
  fromDate?: string
  toDate?: string
  departmentId?: string
  punchKind?: string
  mapping?: string
  dataSource?: string
  device?: string
  sort?: string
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
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === "string" && value) params.set(key, value)
  }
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
