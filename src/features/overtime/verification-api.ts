import { apiRequest } from "@/services/api-client"
import type { EvidenceChoice, OvertimeEmployeeChoice, OvertimePlan, OvertimeRequest } from "./overtime-api"

export const verificationOutcomes = ["Verified", "Partially verified", "Not performed", "Requires review"]
export const compensationStatuses = ["Pending", "Handed off", "Settled", "Reversed", "CTO credited", "Reversal pending", "Expired", "Requires reconciliation", "Reconciled"]
export type VerificationRow = { id: string; employeeId: string; employeeName: string; workDate: string; requestId: string | null;
  approvedMinutes: number; verifiedMinutes: number; outcome: number | null }
type Reference = Pick<EvidenceChoice, "documentId" | "versionId">
type PunchReference = { source: string; instance: string; transactionId: string }
type Punch = { reference: PunchReference; occurredAt: string; state: string }
export type VerificationRevision = { record: VerificationRow; version: number; remarks: string; recordedAt: string;
  allowsPayroll: boolean; allowsCto: boolean;
  snapshot: { timeZone: string; actual: { start: string; end: string } | null; breakMinutes: number; actualMinutes: number;
    documents: Reference[]; punches: PunchReference[]; reviewIssues: string[] } }
export type VerificationDetail = { record: VerificationRow; plan: OvertimePlan | null; authorization: OvertimeRequest["authorization"];
  history: VerificationRevision[] }
export type VerificationInput = { operationId: string; version: number; employeeId: string; workDate: string;
  start: string | null; end: string | null; unpaidBreakMinutes: number; notPerformed: boolean; sendToReview: boolean;
  remarks: string; documents: Reference[]; punches: PunchReference[] }

const path = "/api/overtime/verification"
export const verificationApi = {
  queue: (companyId: string, filters: URLSearchParams, signal?: AbortSignal) =>
    apiRequest<VerificationRow[]>(`${path}?${filters}`, { companyId, signal }),
  detail: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<VerificationDetail>(`${path}/${id}`, { companyId, signal }),
  options: (companyId: string, signal?: AbortSignal) => apiRequest<OvertimeEmployeeChoice[]>(`${path}/options`, { companyId, signal }),
  punches: (companyId: string, employeeId: string, date: string, signal?: AbortSignal) =>
    apiRequest<Punch[]>(`${path}/punches/${employeeId}?date=${date}`, { companyId, signal }),
  documents: (companyId: string, employeeId: string, signal?: AbortSignal) =>
    apiRequest<EvidenceChoice[]>(`${path}/documents/${employeeId}`, { companyId, signal }),
  record: (companyId: string, id: string, body: VerificationInput, resolve: boolean) => apiRequest<VerificationRevision>(
    `${path}/${id}${resolve ? "/resolve" : ""}`, { companyId, body, method: resolve ? "POST" : "PUT" }),
  reopen: (companyId: string, id: string, body: { operationId: string; version: number; remarks: string }) =>
    apiRequest<VerificationRevision>(`${path}/${id}/reopen`, { companyId, body, method: "POST" }),
}
