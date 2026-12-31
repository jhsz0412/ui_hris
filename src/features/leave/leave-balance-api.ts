import { apiRequest } from "@/services/api-client"
import { leaveReadScope } from "./leave-api"

const root = "/api/leave/balances"

export type PeriodInput = { leaveTypeId: string; name: string; startDate: string; endDate: string; rowVersion?: string }
export type Period = PeriodInput & { id: string; leaveTypeName: string }
export type BalanceKey = { employeeId: string; leaveTypeId: string; leavePeriodId: string }
export type Balance = BalanceKey & {
  employeeName: string; employeeNumber: string; leaveTypeName: string; leavePeriodName: string
  periodStartDate: string; periodEndDate: string; grantedDays: number; adjustedDays: number
  reservedDays: number; consumedDays: number; availableDays: number
  expiredDays?: number; nextExpiry?: string | null; nextExpiringDays?: number; ctoAvailableDays?: number
}
type BalanceOptions = {
  employees: { id: string; name: string; employeeNumber: string }[]
  leaveTypes: { id: string; name: string; requiresBalance: boolean }[]
  periods: Period[]
}
type Entry = {
  id: string; entryType: string; grantedDelta: number; adjustedDelta: number
  reservedDelta: number; consumedDelta: number; reason: string | null; createdAtUtc: string
  overtimeSourceId?: string | null; expiresOn?: string | null
}
type BalanceChange = BalanceKey & { days: number; reason: string; idempotencyKey: string }
export type CreditRun = {
  operation: number; periodId: string; employeeIds: string[]; effectiveDate: string
  days?: number; reason?: string; operationId: string
}
type CreditResult = { employeeId: string; employeeName: string; days: number; status: string }

export const balanceApi = {
  mine: (company: string, signal: AbortSignal) =>
    apiRequest<Balance[]>(root + "/me", { ...leaveReadScope(company), signal }),
  myHistory: (company: string, signal: AbortSignal, { leaveTypeId, leavePeriodId }: BalanceKey) =>
    apiRequest<Entry[]>(root + "/me/history?" + new URLSearchParams({ leaveTypeId, leavePeriodId }), { ...leaveReadScope(company), signal }),
  list: (company: string, signal: AbortSignal, employeeId: string) =>
    apiRequest<Balance[]>(root + "?" + new URLSearchParams(employeeId ? { employeeId } : {}),
      { ...leaveReadScope(company), signal }),
  options: (company: string, signal: AbortSignal) =>
    apiRequest<BalanceOptions>(root + "/options", { ...leaveReadScope(company), signal }),
  history: (company: string, signal: AbortSignal, { employeeId, leaveTypeId, leavePeriodId }: BalanceKey) =>
    apiRequest<Entry[]>(root + "/history?" + new URLSearchParams({ employeeId, leaveTypeId, leavePeriodId, take: "500" }),
      { ...leaveReadScope(company), signal }),
  savePeriod: (companyId: string, body: PeriodInput, id?: string) =>
    apiRequest<Period>(root + "/periods" + (id ? "/" + id : ""), { companyId, body, method: id ? "PUT" : "POST" }),
  deletePeriod: (companyId: string, period: Period) =>
    apiRequest<void>(root + "/periods/" + period.id + "?" + new URLSearchParams({ rowVersion: period.rowVersion ?? "" }),
      { companyId, method: "DELETE" }),
  change: (companyId: string, kind: "grants" | "adjustments", body: BalanceChange) =>
    apiRequest<{ account: Balance; entry: Entry; replayed: boolean }>(root + "/" + kind, { companyId, body, method: "POST" }),
  credits: (companyId: string, body: CreditRun, execute: boolean) =>
    apiRequest<CreditResult[]>(root + "/credits/" + (execute ? "execute" : "preview"), { companyId, body, method: "POST" }),
}
