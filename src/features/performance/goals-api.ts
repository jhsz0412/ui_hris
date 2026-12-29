import { apiRequest } from "@/services/api-client"

export type GoalTarget = {
  title: string; description: string | null; measurementType: number; unit: string | null; baseline: number | null
  target: number | null; direction: number | null; targetDate: string; expectedOutcome: string
}
export type Evidence = { documentId: string; versionId: string; name: string }
export type Goal = {
  id: string; category: number; criterion: number; weight: number; target: GoalTarget; status: number
  proposedBy: number; actual: number | null; attainment: number | null; remarks: string | null
  qualitativeAchievement: boolean | null; verificationRemarks: string | null; evidence: Evidence | null; rowVersion: string
}
export type GoalCriterion = { category: number; criterion: number; categoryName: string; name: string; weight: number }
export type GoalsView = {
  goals: Goal[]; criteria: GoalCriterion[]; documents: Evidence[]; participant: number; mayPropose: boolean; mayReport: boolean; employeeId: string
}
export type GoalAction = "agree" | "amend" | "progress" | "resolve" | "cancel"
export type GoalCommand = {
  action: GoalAction; rowVersion: string; target?: GoalTarget; actual?: number | null; qualitativeAchievement?: boolean | null
  remarks?: string; documentId?: string; documentVersionId?: string; reason?: string
}
export type OwnAssignment = { id: string; periodId: string; periodName: string; status: number }

const root = "/api/performance"
const goalPath = (evaluation: string, self: boolean) => root + (self ? "/mine/" : "/evaluations/") + evaluation + "/goals"

export const goalsApi = {
  mine: (companyId: string, signal: AbortSignal) =>
    apiRequest<OwnAssignment[]>(root + "/mine", { companyId, companyIds: [companyId], signal }),
  list: (companyId: string, evaluation: string, self: boolean, signal: AbortSignal) =>
    apiRequest<GoalsView>(goalPath(evaluation, self), { companyId, companyIds: [companyId], signal }),
  save: (companyId: string, evaluation: string, self: boolean, criterion: GoalCriterion, target: GoalTarget, goal?: Goal) =>
    apiRequest<string>(goalPath(evaluation, self) + (goal ? "/" + goal.id : ""), {
      companyId, method: goal ? "PUT" : "POST",
      body: { category: criterion.category, criterion: criterion.criterion, target, rowVersion: goal?.rowVersion },
    }),
  command: (companyId: string, evaluation: string, self: boolean, goal: Goal, command: GoalCommand) =>
    apiRequest<string>(goalPath(evaluation, self) + "/" + goal.id + "/commands", { companyId, method: "POST", body: command }),
}
