import { apiRequest } from "@/services/api-client"

const typesRoot = "/api/leave/types"
const calendarRoot = "/api/leave/calendar"

export type LeaveEmploymentTypeOption = { id: string; code: string; name: string; isActive: boolean }
export type LeavePolicyOptions = { employmentTypes: LeaveEmploymentTypeOption[]; localToday: string; timeZoneId: string; jobClassifications?: string[] }
export type LeaveTypeEligibility = { employmentTypeId: string; isEligible: boolean }
export type LeavePolicySettings = {
  annualEntitlementDays: number | null; creditMethod: number; minimumTenureMonths: number
  jobClassification: string | null; allowFullDay: boolean; allowHalfDay: boolean; allowHourly: boolean
  maximumAdvanceDays: number | null; maximumCarryoverDays: number | null; creditExpirationDays: number | null
}
export type LeaveType = {
  id: string
  code: string
  name: string
  description: string | null
  isPaid: boolean
  requiresBalance: boolean
  requiresAttachment: boolean
  minimumNoticeDays: number
  maximumDaysPerRequest: number | null
  defaultEligible: boolean
  isActive: boolean
  eligibility: LeaveTypeEligibility[]
  rowVersion: string
  settings?: LeavePolicySettings
}
export type LeaveTypePayload = {
  code: string
  name: string
  description: string | null
  isPaid: boolean
  requiresBalance: boolean
  requiresAttachment: boolean
  minimumNoticeDays: number
  maximumDaysPerRequest: number | null
  defaultEligible: boolean
  isActive: boolean
  eligibility: LeaveTypeEligibility[]
  rowVersion?: string
  settings?: LeavePolicySettings
}
export type LeaveDayPortion = 1 | 2
export type LeaveDaySelection = { date: string; portion: LeaveDayPortion }
export type LeavePreviewInput = {
  startDate: string
  endDate: string
  days?: LeaveDaySelection[] | null
  employmentTypeId?: string | null
}
export type LeaveCalculatedDay = { date: string; portion: LeaveDayPortion; days: number }
export type LeavePreviewResult = {
  leaveTypeId: string
  startDate: string
  endDate: string
  totalDays: number
  days: LeaveCalculatedDay[]
  timeZoneId: string
  localToday: string
  earliestStartDate: string
  minimumNoticeDays: number
  maximumDaysPerRequest: number | null
  workingDaysInRange: number
  holidaysInRange: string[]
  employmentTypeId: string | null
  isEligibleForEmploymentType: boolean | null
}
export type LeaveWorkweek = {
  monday: boolean
  tuesday: boolean
  wednesday: boolean
  thursday: boolean
  friday: boolean
  saturday: boolean
  sunday: boolean
  rowVersion: string
}
export type LeaveWorkweekInput = Omit<LeaveWorkweek, "rowVersion"> & { rowVersion?: string }
export type LeaveHoliday = {
  id: string
  date: string
  name: string
  rowVersion: string
}
export type LeaveHolidayInput = { date: string; name: string; rowVersion?: string }
export type LeaveCalendarData = {
  workweek: LeaveWorkweek | null
  holidays: LeaveHoliday[]
  timeZoneId: string
  localToday: string
}

export const leaveReadScope = (companyId?: string) =>
  companyId ? { companyId, companyIds: [companyId] } : {}

export const leaveApi = {
  types: (signal?: AbortSignal, companyId?: string) =>
    apiRequest<LeaveType[]>(typesRoot, { signal, ...leaveReadScope(companyId) }),
  options: (signal?: AbortSignal, companyId?: string) =>
    apiRequest<LeavePolicyOptions>(typesRoot + "/options", { signal, ...leaveReadScope(companyId) }),
  saveType: (payload: LeaveTypePayload, id?: string, companyId?: string) =>
    apiRequest<LeaveType>(id ? typesRoot + "/" + id : typesRoot,
      { method: id ? "PUT" : "POST", body: payload, companyId }),
  setTypeStatus: (id: string, isActive: boolean, rowVersion: string, companyId?: string) =>
    apiRequest<LeaveType>(typesRoot + "/" + id + "/status",
      { method: "PUT", body: { isActive, rowVersion }, companyId }),
  preview: (id: string, input: LeavePreviewInput, companyId?: string) =>
    apiRequest<LeavePreviewResult>(typesRoot + "/" + id + "/preview",
      { method: "POST", body: input, companyId }),
  calendar: (signal?: AbortSignal, companyId?: string) =>
    apiRequest<LeaveCalendarData>(calendarRoot, { signal, ...leaveReadScope(companyId) }),
  saveWorkweek: (input: LeaveWorkweekInput, companyId?: string) =>
    apiRequest<LeaveWorkweek>(calendarRoot + "/workweek", { method: "PUT", body: input, companyId }),
  addHoliday: (input: LeaveHolidayInput, companyId?: string) =>
    apiRequest<LeaveHoliday>(calendarRoot + "/holidays", { method: "POST", body: input, companyId }),
  updateHoliday: (id: string, input: LeaveHolidayInput, companyId?: string) =>
    apiRequest<LeaveHoliday>(calendarRoot + "/holidays/" + id, { method: "PUT", body: input, companyId }),
  deleteHoliday: (id: string, rowVersion: string, companyId?: string) =>
    apiRequest<void>(calendarRoot + "/holidays/" + id + "?" + new URLSearchParams({ rowVersion }).toString(),
      { method: "DELETE", companyId }),
}
