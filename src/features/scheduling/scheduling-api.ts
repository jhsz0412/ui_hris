import { apiRequest } from "@/services/api-client"

export type BreakInput = { startMinute: number; endMinute: number; isPaid: boolean }
export type ShiftInput = {
  code: string; name: string; startTime: string; endTime: string; endDayOffset: number
  isActive: boolean; breaks: BreakInput[]; rowVersion?: string
}
export type Shift = ShiftInput & { id: string; revisionId: string; version: number; expectedMinutes: number }
type Interval = { start: string; end: string }
export type ResolvedShift = { interval: Interval; unpaidBreaks: Interval[]; expectedMinutes: number; timeZoneId: string }

const root = "/api/scheduling/shifts"
export const schedulingRead = (companyId: string, signal?: AbortSignal) => ({ companyId, companyIds: [companyId], signal })

export const schedulingApi = {
  shifts: (companyId: string, signal?: AbortSignal) => apiRequest<Shift[]>(root, schedulingRead(companyId, signal)),
  saveShift: (companyId: string, input: ShiftInput, id?: string) =>
    apiRequest<Shift>(id ? root + "/" + id : root, { companyId, method: id ? "PUT" : "POST", body: input }),
  resolveShift: (companyId: string, id: string, workDate: string) =>
    apiRequest<ResolvedShift>(root + "/" + id + "/preview?" + new URLSearchParams({ workDate }), schedulingRead(companyId)),
}

export type PatternDay = { dayNumber: number; shiftRevisionId: string | null; isRest: boolean }
export type PatternInput = { code: string; name: string; kind: number; cycleLength: number; isActive: boolean; days: PatternDay[]; rowVersion?: string }
export type Pattern = PatternInput & { id: string; revisionId: string; version: number }
export type PatternPreview = { workDate: string; cycleDay: number; isRest: boolean; shiftName?: string; shift?: ResolvedShift }
const patternsRoot = "/api/scheduling/patterns"

export const patternsApi = {
  list: (company: string, signal?: AbortSignal) => apiRequest<Pattern[]>(patternsRoot, schedulingRead(company, signal)),
  shifts: (company: string, signal?: AbortSignal) => apiRequest<Shift[]>(patternsRoot + "/shifts", schedulingRead(company, signal)),
  save: (companyId: string, body: PatternInput, id?: string) =>
    apiRequest<Pattern>(id ? patternsRoot + "/" + id : patternsRoot, { companyId, method: id ? "PUT" : "POST", body }),
  preview: (company: string, id: string, anchor: string, from: string, to: string) =>
    apiRequest<PatternPreview[]>(patternsRoot + "/" + id + "/preview?" + new URLSearchParams({ anchor, from, to }), schedulingRead(company)),
}
