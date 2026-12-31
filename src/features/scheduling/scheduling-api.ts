import { apiRequest } from "@/services/api-client"

export type BreakInput = { startMinute: number; endMinute: number; isPaid: boolean }
export type ShiftSegmentInput = { startDayOffset: number; startTime: string; endDayOffset: number; endTime: string }
export type GracePeriodInput = {
  enabled: boolean; minutes: number; startFromGrace: boolean; preCaptureMinutes: number; postCaptureMinutes: number
}
export type FlexibleSettingsInput = {
  requiredNetMinutes: number; earliestTimeIn: string; latestTimeIn: string; latestTimeOut: string
  breakRule: number; coreStart?: string | null; coreEnd?: string | null
  latestTimeInDayOffset?: number; latestTimeOutDayOffset?: number
  coreStartDayOffset?: number; coreEndDayOffset?: number
}
export type OvertimeSettingsInput = {
  maximumApplicationMinutes: number | null; maximumUnpaidBreakMinutes: number | null
  maximumDailyMinutes: number | null; minimumDailyMinutes: number | null
  minimumApplicationMinutes: number | null; allowBeforeShift: boolean | null
  allowAfterShift: boolean | null; autoBreakThresholdMinutes: number | null
  autoBreakDeductionMinutes: number | null
}
export type NightDifferentialInput = {
  kind: number; enabled: boolean; startDayOffset: number; startTime: string
  endDayOffset: number; endTime: string
}
export type ShiftInput = {
  code: string; name: string; startTime: string; endTime: string; endDayOffset: number
  isActive: boolean; breaks: BreakInput[]; rowVersion?: string
  description?: string; shiftType?: number; segments?: ShiftSegmentInput[]
  schedulingMode?: number; gracePeriod?: GracePeriodInput; flexible?: FlexibleSettingsInput
  overtime?: OvertimeSettingsInput; nightDifferential?: NightDifferentialInput[]
}
export type Shift = ShiftInput & {
  id: string; revisionId: string; version: number; description: string; shiftType: number
  grossMinutes: number; breakMinutes: number; unpaidBreakMinutes: number; expectedMinutes: number
  segments: ShiftSegmentInput[]; schedulingMode: number; gracePeriod: GracePeriodInput
  flexible?: FlexibleSettingsInput | null; overtime?: OvertimeSettingsInput | null
  nightDifferential?: NightDifferentialInput[] | null
}
type Interval = { start: string; end: string }
export type ResolvedBreak = { interval: Interval; isPaid: boolean; isSegmentGap?: boolean }
export type GracePeriodPreview = GracePeriodInput & {
  captureStart: string; captureEnd: string; graceUntil?: string | null
}
export type FlexibleWindowPreview = {
  earliestTimeIn: string; latestTimeIn: string; latestTimeOut: string
  coreStart?: string | null; coreEnd?: string | null; requiredNetMinutes: number; breakRule: number
}
export type ResolvedNightDifferentialWindow = { kind: number; interval: Interval }
export type ResolvedShift = {
  workDate?: string; interval: Interval; unpaidBreaks: Interval[]; breaks?: ResolvedBreak[]
  expectedMinutes: number; timeZoneId: string; schedulingMode?: number
  gracePeriod?: GracePeriodPreview; flexible?: FlexibleWindowPreview | null
  overtime?: OvertimeSettingsInput | null
  nightDifferentialWindows?: ResolvedNightDifferentialWindow[]
}

const root = "/api/scheduling/shifts"
export const schedulingRead = (companyId: string, signal?: AbortSignal) => ({ companyId, companyIds: [companyId], signal })

export const schedulingApi = {
  shifts: (companyId: string, signal?: AbortSignal) => apiRequest<Shift[]>(root, schedulingRead(companyId, signal)),
  saveShift: (companyId: string, input: ShiftInput, id?: string) =>
    apiRequest<Shift>(id ? root + "/" + id : root, { companyId, method: id ? "PUT" : "POST", body: input }),
  resolveShift: (companyId: string, id: string, workDate: string) =>
    apiRequest<ResolvedShift>(root + "/" + id + "/preview?" + new URLSearchParams({ workDate }), schedulingRead(companyId)),
}

export type PatternDay = {
  dayNumber: number; shiftRevisionId: string | null; isRest: boolean
  lineName?: string | null; location?: string | null
  workLocationId?: string | null
  startTimeOverride?: string | null; endTimeOverride?: string | null; endDayOffsetOverride?: number | null
}
export type PatternInput = {
  code: string; name: string; description?: string; kind: number; cycleLength: number; isActive: boolean
  days: PatternDay[]; rowVersion?: string
}
export type Pattern = Omit<PatternInput, "description"> & { id: string; revisionId: string; version: number; description: string }
export type PatternPreview = {
  workDate: string; cycleDay: number; isRest: boolean; shiftName?: string; shift?: ResolvedShift
  lineName?: string | null; location?: string | null; isTimeOverridden?: boolean
}
const patternsRoot = "/api/scheduling/patterns"

export const patternsApi = {
  list: (company: string, signal?: AbortSignal) => apiRequest<Pattern[]>(patternsRoot, schedulingRead(company, signal)),
  shifts: (company: string, signal?: AbortSignal) => apiRequest<Shift[]>(patternsRoot + "/shifts", schedulingRead(company, signal)),
  locations: (company: string, signal?: AbortSignal) =>
    apiRequest<{ id: string; name: string }[]>(patternsRoot + "/work-locations", schedulingRead(company, signal)),
  save: (companyId: string, body: PatternInput, id?: string) =>
    apiRequest<Pattern>(id ? patternsRoot + "/" + id : patternsRoot, { companyId, method: id ? "PUT" : "POST", body }),
  preview: (company: string, id: string, anchor: string, from: string, to: string) =>
    apiRequest<PatternPreview[]>(patternsRoot + "/" + id + "/preview?" + new URLSearchParams({ anchor, from, to }), schedulingRead(company)),
}

export type ScheduleEmployee = { id: string; name: string; number: string; departmentId: string | null }
export type ScheduleOptions = { employees: ScheduleEmployee[]; departments: { id: string; name: string }[];
  patterns: { revisionId: string; name: string; version: number; cycleLength?: number; kind?: number }[];
  localToday: string; shifts?: Shift[] }
export type AssignmentType = 1 | 2
export type AssignmentInput = { employeeIds: string[]; patternVersionId: string; cycleAnchorDate: string;
  effectiveFrom: string; effectiveTo: string | null; rowVersion?: string; name?: string | null;
  assignmentType?: AssignmentType; shiftRevisionId?: string | null; workingDays?: number[] | null;
  rotationStartPosition?: number | null; remarks?: string | null; templateRevisionId?: string | null;
  replaceConflicts?: boolean; operationId?: string | null; assignmentId?: string | null }
export type Assignment = {
  id: string; employeeId: string; patternVersionId: string; cycleAnchorDate: string; effectiveFrom: string;
  effectiveTo: string | null; rowVersion?: string; name: string; assignmentType: AssignmentType;
  shiftRevisionId?: string | null; workingDays?: number[] | null; rotationStartPosition?: number | null;
  remarks?: string | null; createdAtUtc: string; durationDays?: number | null
}
export type AssignmentConflictType = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
type ScheduleShiftDetails = {
  shiftCode?: string | null; shiftType?: number | null; schedulingMode?: number | null
  shiftVersion?: number | null; isOvernight?: boolean; flexibleWindow?: FlexibleWindowPreview | null
  workingIntervals?: Interval[] | null; gracePeriodPreview?: GracePeriodPreview | null
  resolvedNightDifferentialWindows?: ResolvedNightDifferentialWindow[] | null
}
export type AssignmentPreviewDay = ScheduleShiftDetails & {
  employeeId: string; workDate: string; isRest: boolean; shiftName?: string | null;
  shiftRevisionId?: string | null; startsAt?: string | null; endsAt?: string | null; expectedMinutes: number;
  timeZoneId?: string | null; lineName?: string | null; location?: string | null; isTimeOverridden?: boolean
  breaks?: ResolvedBreak[] | null
}
export type AssignmentConflict = {
  type: AssignmentConflictType; employeeId?: string | null; workDate?: string | null; message: string;
  referenceId?: string | null; canReplace: boolean
}
export type AssignmentPreview = {
  effectiveFrom: string; effectiveTo?: string | null; durationDays?: number | null; workingDays: number;
  restDays: number; totalExpectedMinutes: number; days: AssignmentPreviewDay[];
  conflicts: AssignmentConflict[]; canSave: boolean; requiresReplacement: boolean; requiresAcknowledgement: boolean
  reconciliation?: ReconciliationItem[] | null; requiresReconciliation?: boolean
}
export type ReconciliationItem = {
  recordType: string; recordId: string; employeeId: string; workDate: string; status: string; message: string
}
export type ScheduleDay = ScheduleShiftDetails & {
  employeeId: string; workDate: string; status: number; isPublished: boolean; shiftName?: string | null
  timeZoneId?: string | null; startsAt?: string | null; endsAt?: string | null; expectedMinutes: number
  revisionId?: string | null; revision?: number | null; isCurrent?: boolean | null
  holidayName?: string | null; breaks: ResolvedBreak[]
}
export type PublicationInput = { employeeIds: string[]; from: string; to: string; replaceConflicts?: boolean;
  operationId?: string | null; acknowledgeReconciliation?: boolean }
export type Publication = { days: ScheduleDay[]; errors: string[]; created: number;
  reconciliation?: ReconciliationItem[] | null; requiresReconciliation?: boolean }
const schedulesRoot = "/api/scheduling/schedules"
function scheduleQuery(employees: string[], values: Record<string, string>) {
  const query = new URLSearchParams(values)
  employees.forEach(id => query.append("employeeIds", id))
  return query
}

export const schedulesApi = {
  options: (company: string, signal?: AbortSignal) => apiRequest<ScheduleOptions>(schedulesRoot + "/options", schedulingRead(company, signal)),
  assignments: (company: string, employee: string, signal?: AbortSignal) =>
    apiRequest<Assignment[]>(schedulesRoot + "/assignments/" + employee, schedulingRead(company, signal)),
  targets: (companyId: string, employeeIds: string[], departmentId: string | null, search?: string | null) =>
    apiRequest<ScheduleEmployee[]>(schedulesRoot + "/assignment-targets?" + scheduleQuery(employeeIds, {
      ...(departmentId ? { departmentId } : {}), ...(search ? { search } : {}),
    }), schedulingRead(companyId)),
  previewAssignment: (companyId: string, body: AssignmentInput) =>
    apiRequest<AssignmentPreview>(schedulesRoot + "/assignments/preview", { companyId, method: "POST", body }),
  assign: (companyId: string, body: AssignmentInput, id?: string) =>
    apiRequest<Assignment[]>(schedulesRoot + "/assignments" + (id ? "/" + id : ""), { companyId, method: id ? "PUT" : "POST", body }),
  publish: (companyId: string, body: PublicationInput, preview: boolean) => preview
    ? apiRequest<Publication>(schedulesRoot + "/publication-preview?" + scheduleQuery(body.employeeIds, {
      from: body.from, to: body.to, replaceConflicts: String(!!body.replaceConflicts),
    }), schedulingRead(companyId))
    : apiRequest<Publication>(schedulesRoot + "/publish", { companyId, method: "POST", body }),
  mine: (company: string, from: string, to: string, signal?: AbortSignal) =>
    apiRequest<ScheduleDay[]>(schedulesRoot + "/mine?" + new URLSearchParams({ from, to }), schedulingRead(company, signal)),
  history: (company: string, employeeId: string, workDate: string, signal?: AbortSignal) =>
    apiRequest<ScheduleDay[]>(schedulesRoot + "/publication-history/" + employeeId + "?" +
      new URLSearchParams({ workDate }), schedulingRead(company, signal)),
}

export type ChangeLine = { workDate: string; originalRevisionId: string; shiftRevisionId: string | null; remarks?: string | null }
export type ChangeEvidence = { documentId: string; versionId: string; name: string }
export type ChangeInput = { employeeId: string | null; workDate: string; originalRevisionId: string;
  shiftRevisionId: string | null; isRest: boolean; reason: string; rowVersion?: string; authorizeHolidayWork: boolean;
  acknowledgeReconciliation?: boolean; lines?: ChangeLine[]; evidence?: Omit<ChangeEvidence, "name">[] }
export type ScheduleChange = { id: string; employeeId: string; workDate: string; originalRevisionId: string;
  proposedShiftRevisionId: string | null; reason: string; approvalStatus: string; applicationStatus: string;
  conflict?: string | null; rowVersion: string; canCancel: boolean; lines?: ChangeLine[]; evidence?: ChangeEvidence[] }
export type ChangeOptions = { employeeId?: string | null; localToday: string; employees: ScheduleEmployee[]; shifts: Shift[] }
type ChangeDetails = { application: ScheduleChange; history: { id: string; event: string; occurredAtUtc: string; details?: string }[];
  evidence?: ChangeEvidence[] }
export type ChangePreview = { original: ScheduleDay; proposed: ScheduleDay;
  reconciliation?: ReconciliationItem[] | null; requiresReconciliation?: boolean;
  lines?: { original: ScheduleDay; proposed: ScheduleDay; remarks?: string }[] }
const changeRoot = "/api/scheduling/changes"
export const changesApi = {
  list: (company: string, signal?: AbortSignal) => apiRequest<ScheduleChange[]>(changeRoot, schedulingRead(company, signal)),
  options: (company: string, signal?: AbortSignal) => apiRequest<ChangeOptions>(changeRoot + "/options", schedulingRead(company, signal)),
  detail: (company: string, id: string, signal?: AbortSignal) => apiRequest<ChangeDetails>(changeRoot + "/" + id, schedulingRead(company, signal)),
  current: (company: string, employeeId: string, from: string, to: string) =>
    apiRequest<ScheduleDay[]>(changeRoot + "/current?" + new URLSearchParams({ employeeId, from, to }), schedulingRead(company)),
  evidence: (company: string, employeeId: string, signal?: AbortSignal) =>
    apiRequest<ChangeEvidence[]>(changeRoot + "/evidence?" + new URLSearchParams({ employeeId }), schedulingRead(company, signal)),
  preview: (companyId: string, body: ChangeInput, hr: boolean) =>
    apiRequest<ChangePreview>(changeRoot + (hr ? "/override/preview" : "/preview"), { companyId, method: "POST", body }),
  save: (companyId: string, body: ChangeInput, id?: string, hr?: boolean) =>
    apiRequest<ScheduleChange>(changeRoot + (id ? "/" + id : hr ? "/override" : ""), { companyId, method: id ? "PUT" : "POST", body }),
  action: (companyId: string, id: string, action: "submit" | "cancel" | "dismiss-conflict", body?: { rowVersion: string; reason?: string }) =>
    apiRequest<ScheduleChange>(changeRoot + "/" + id + "/" + action, { companyId, method: "POST", body }),
}
