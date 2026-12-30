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

export const overtimeApi = {
  policies: (companyId: string, signal?: AbortSignal) => apiRequest<OvertimePolicy[]>(path, { companyId, signal }),
  policyOptions: (companyId: string, signal?: AbortSignal) => apiRequest<PolicyOptions>(`${path}/options`, { companyId, signal }),
  publishPolicy: (companyId: string, body: Omit<OvertimePolicy, "id"> & { operationId: string }) =>
    apiRequest<OvertimePolicy>(path, { method: "POST", companyId, body }),
}
