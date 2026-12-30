import { apiRequest } from "@/services/api-client"
import type { MyOvertimeActivityRow, OvertimeEmployeeChoice, OvertimeRequestRow, PolicyChoice } from "./overtime-api"

type Counters = { pendingSubmission: number; underApproval: number; awaitingVerification: number; needsVerificationReview: number;
  pendingPayroll: number; ctoCredits: number; ctoReconciliation: number; policyExceptions: number; outstandingCompensation: number }
export type OvertimeReportBucket = { key: string; label: string; requestedMinutes: number; approvedMinutes: number; verifiedMinutes: number }
export type OvertimeOverview = { from: string; to: string; counts: Counters; total: OvertimeReportBucket;
  departments: OvertimeReportBucket[]; employments: OvertimeReportBucket[]; periods: OvertimeReportBucket[];
  classifications: OvertimeReportBucket[]; departmentOptions: PolicyChoice[]; employeeOptions: OvertimeEmployeeChoice[] }
type OvertimeEmployeeHistory = { open: Counters; requests: OvertimeRequestRow[]; actualWork: MyOvertimeActivityRow[] }

export const reportingApi = {
  overview: (companyId: string, filters: URLSearchParams, signal?: AbortSignal) =>
    apiRequest<OvertimeOverview>(`/api/overtime/overview?${filters}`, { companyId, signal }),
  employee: (companyId: string, employee: string, signal?: AbortSignal) =>
    apiRequest<OvertimeEmployeeHistory>(`/api/overtime/employees/${employee}/history`, { companyId, signal }),
}
