import { apiRequest } from "@/services/api-client"

export type CtoRules = {
  leaveTypeId: string
  creditMinutes: number
  overtimeMinutes: number
  minutesPerLeaveDay: number
  maximumCreditMinutes: number
  expiresAfterDays: number
  authorizationReference: string
}

export type OvertimeRules = {
  employmentTypeIds: string[]
  employmentStatusIds: string[]
  allowBeforeShift: boolean
  allowAfterShift: boolean
  allowRestDays: boolean
  allowHolidays: boolean
  advanceFilingDays: number | null
  retroactiveFilingDays: number | null
  minimumMinutes: number | null
  maximumDailyMinutes: number | null
  maximumWeeklyMinutes: number | null
  maximumMonthlyMinutes: number | null
  minimumUnpaidBreakMinutes: number
  rounding: number
  roundingIncrementMinutes: number
  requiresReason: boolean
  requiresAttachment: boolean
  requiresApproval: boolean
  requiresVerificationEvidence: boolean
  allowPartialApproval: boolean
  allowPolicyExceptions: boolean
  allowPaidOvertime: boolean
  cto: CtoRules | null
}

export type OvertimePolicy = { id: string; name: string; effectiveFrom: string | null; rules: OvertimeRules }
export type PolicyChoice = { id: string; name: string }
export type PolicyOptions = { employmentTypes: PolicyChoice[]; employmentStatuses: PolicyChoice[]; leaveTypes: PolicyChoice[] }

const path = "/api/overtime/policies"
const requests = "/api/overtime/requests"

export const requestStates = ["Draft", "Submitted", "Under approval", "Returned", "Approved", "Rejected", "Withdrawn", "Cancelled"]
export const workClasses = ["Missing schedule", "Working day", "Rest day", "Holiday"]

export type OvertimeEmployeeChoice = { id: string; number: string; name: string }
type EvidenceRef = { documentId: string; versionId: string }
export type EvidenceChoice = EvidenceRef & { name: string }
export type OvertimeDraft = {
  employeeId: string; workDate: string; start: string; end: string; unpaidBreakMinutes: number;
  preferCto: boolean; reason: string | null; exceptionReason: string | null; evidence: EvidenceRef[] | null;
}

export type OvertimePlan = {
  employment: { employeeId: string; employeeNumber: string; name: string }
  timeZone: string
  policyName: string | null
  policyRules: OvertimeRules | null
  window: { start: string; end: string }
  unpaidBreakMinutes: number
  requestedMinutes: number
  preferCto: boolean
  segments: { date: string; start: string; end: string; minutes: number; classification: number }[]
  schedule: { date: string; published: boolean; classification: number; shift: string | null; holiday: string | null;
    startsAt: string | null; endsAt: string | null }[]
}

export type OvertimePreview = { plan: OvertimePlan; issues: { message: string; canOverride: boolean }[]; canAuthorizeException: boolean }
export type OvertimeRequestRow = { id: string; employeeId: string; employeeName: string; employeeNumber: string;
  workDate: string; state: number; requestedMinutes: number }
export type OvertimeRequest = { id: string; workDate: string; state: number; version: number; plan: OvertimePlan;
  reason: string | null; exceptionReason: string | null; exceptions: string[]; evidence: EvidenceRef[];
  history: { version: number; action: string; state: number; occurredAt: string }[];
  approvalRequestId: string | null; reviewTarget: number | null; reviewReason: string | null; allowsPartialApproval: boolean;
  authorization: { window: { start: string; end: string }; unpaidBreakMinutes: number; minutes: number } | null;
  progress?: MyOvertimeActivityRow | null }
export type MyOvertimeActivityRow = { verificationId: string; requestId: string | null; workDate: string; approvedMinutes: number;
  actualMinutes: number; verifiedMinutes: number; outcome: number;
  compensation: { kind: number; status: number; leaveDays: number | null; expiresOn: string | null }[] }
type MyOvertimeContext = { workDate: string; timeZone: string; policyName: string | null; allowsCto: boolean; schedule: OvertimePlan["schedule"] }
export type OvertimeOperation = { operationId: string; version: number }
export type OvertimeReviewAction = OvertimeOperation & { reason: string; start?: string; end?: string; unpaidBreakMinutes?: number }

export const overtimeApi = {
  policies: (companyId: string, signal?: AbortSignal) => apiRequest<OvertimePolicy[]>(path, { companyId, signal }),
  policyOptions: (companyId: string, signal?: AbortSignal) => apiRequest<PolicyOptions>(`${path}/options`, { companyId, signal }),
  publishPolicy: (companyId: string, body: Omit<OvertimePolicy, "id"> & { operationId: string }) =>
    apiRequest<OvertimePolicy>(path, { method: "POST", companyId, body }),
  ...requestApi(requests),
  review: (companyId: string, id: string, action: "return" | "cancel" | "partial", body: OvertimeReviewAction) =>
    apiRequest<OvertimeRequest>(`${requests}/${id}/${action}`, { companyId, body, method: "POST" }),
}

function requestApi(requests: string) {
  return {
  requests: (companyId: string, filters: URLSearchParams, signal?: AbortSignal) =>
    apiRequest<OvertimeRequestRow[]>(`${requests}?${filters}`, { companyId, signal }),
  request: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<OvertimeRequest>(`${requests}/${id}`, { companyId, signal }),
  employeeOptions: (companyId: string, signal?: AbortSignal) =>
    apiRequest<OvertimeEmployeeChoice[]>(`${requests}/options`, { companyId, signal }),
  evidence: (companyId: string, employeeId: string, signal?: AbortSignal) =>
    apiRequest<EvidenceChoice[]>(`${requests}/evidence/${employeeId}`, { companyId, signal }),
  preview: (companyId: string, id: string | null, body: OvertimeDraft) =>
    apiRequest<OvertimePreview>(`${requests}/preview${id ? `?requestId=${id}` : ""}`, { companyId, body, method: "POST" }),
  saveDraft: (companyId: string, id: string, body: OvertimeOperation & { draft: OvertimeDraft }) =>
    apiRequest<OvertimeRequest>(`${requests}/${id}`, { companyId, body, method: "PUT" }),
  changeState: (companyId: string, id: string, action: "submit" | "withdraw", body: OvertimeOperation) =>
    apiRequest<OvertimeRequest>(`${requests}/${id}/${action}`, { companyId, body, method: "POST" }),
  }
}

const mine = "/api/overtime/mine"
export const myOvertimeApi = {
  ...requestApi(mine),
  context: (companyId: string, workDate: string, signal?: AbortSignal) =>
    apiRequest<MyOvertimeContext>(`${mine}/context?workDate=${workDate}`, { companyId, signal }),
  activity: (companyId: string, signal?: AbortSignal) => apiRequest<MyOvertimeActivityRow[]>(`${mine}/activity`, { companyId, signal }),
}
