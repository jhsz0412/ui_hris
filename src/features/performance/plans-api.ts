import { apiRequest } from "@/services/api-client"
import type { PerformanceChoice } from "./templates-api"

export type Objective = { area: string; concern: string; measure: string; expectedOutcome: string; support: string }
export type PlanDefinition = {
  title: string; start: string; target: string; reviewDates: string[]; objectives: Objective[]; developmentRecommendation: string | null
}
export type PlanInput = { creationKey: string; employeeId: string; supervisorEmployeeId: string; finalResultId: string | null; definition: PlanDefinition; rowVersion?: string }
export type PlanRow = {
  id: string; employeeId: string; employeeName: string; employeeNumber: string; title: string
  supervisorEmployeeId: string; supervisorName: string; start: string; target: string; status: number; overdue: boolean
}
export type ObjectiveUpdate = { objective: number; progress: string; met: boolean }
export type PlanHistory = { action: string; occurredAtUtc: string; remarks: string | null; objectives: ObjectiveUpdate[]; previousTarget: string | null; target: string }
export type PlanDetail = {
  plan: PlanRow; definition: PlanDefinition; linkedResultId: string | null; outcome: number | null; acknowledgedAtUtc: string | null
  canAcknowledge: boolean; history: PlanHistory[]; rowVersion: string
}
export type PlanAction = "activate" | "progress" | "review" | "extend" | "complete" | "cancel"
export type PlanCommand = {
  action: PlanAction; rowVersion: string; remarks?: string; objectives?: ObjectiveUpdate[]; target?: string; reviewDates?: string[]; outcome?: number
}
export type PlanOption = PerformanceChoice & { supervisorId: string | null }
export type PlanOptions = { employees: PlanOption[]; supervisors: PlanOption[] }

const staff = "/api/performance/plans"
const mine = "/api/performance/mine/plans"
const read = <T>(companyId: string, path: string, signal: AbortSignal) =>
  apiRequest<T>(path, { companyId, companyIds: [companyId], signal })
const write = (companyId: string, path: string, body: object, method: "POST" | "PUT" = "POST") =>
  apiRequest<string>(path, { companyId, method, body })

export const plansApi = {
  list: (company: string, self: boolean, signal: AbortSignal, employee?: string) => read<PlanRow[]>(company,
    (self ? mine : staff) + (employee && !self ? "?" + new URLSearchParams({ employee }) : ""), signal),
  detail: (company: string, id: string, self: boolean, signal: AbortSignal) => read<PlanDetail>(company, (self ? mine : staff) + "/" + id, signal),
  options: (company: string, signal: AbortSignal) => read<PlanOptions>(company, staff + "/options", signal),
  results: (company: string, employee: string, signal: AbortSignal) =>
    read<PerformanceChoice[]>(company, staff + "/result-options?" + new URLSearchParams({ employee }), signal),
  save: (company: string, input: PlanInput, id?: string) => write(company, staff + (id ? "/" + id : ""), input, id ? "PUT" : "POST"),
  command: (company: string, id: string, input: PlanCommand) => write(company, staff + "/" + id + "/commands", input),
  acknowledge: (company: string, plan: PlanDetail, comment: string) =>
    write(company, mine + "/" + plan.plan.id + "/acknowledgment", { rowVersion: plan.rowVersion, comment }),
}
