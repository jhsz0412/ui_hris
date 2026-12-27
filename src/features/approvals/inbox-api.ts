import { apiRequest } from "@/services/api-client"
import { companyContext } from "@/services/company-context"
import { workflowReadScope, type DirectoryOption } from "./workflows-api"

const root = "/api/approvals/inbox"
export const requestStatus = { 1: "Pending", 2: "Approved", 3: "Rejected", 4: "Cancelled" } as const
export const taskStatus = { 1: "Waiting", 2: "Pending", 3: "Approved", 4: "Rejected", 5: "Closed" } as const
export const levelStatus = { 1: "Waiting", 2: "Active", 3: "Approved", 4: "Rejected", 5: "Closed" } as const

export type InboxTask = {
  id: string
  companyId: string
  requestId: string
  applicationTypeName: string
  workflowName: string
  workflowVersion: number
  levelNumber: number
  levelName: string
  status: keyof typeof taskStatus
  submittedAtUtc: string
  decisionAtUtc: string | null
}
export type InboxPage = { items: InboxTask[]; hasMore: boolean }
export type InboxRequest = {
  applicationTypeName: string
  workflowName: string
  sourceRecordId: string
  applicant: DirectoryOption
  approvers: DirectoryOption[]
  canDecide: boolean
  progress: {
    request: { requestId: string; workflowRevisionId: string; workflowVersion: number; status: keyof typeof requestStatus }
    approvalMode: 1 | 2
    isBlocked: boolean
    submittedAtUtc: string
    completedAtUtc: string | null
    levels: {
      levelNumber: number
      name: string
      completionRule: 1 | 2
      status: keyof typeof levelStatus
      isBlocked: boolean
      tasks: { taskId: string; approverEmployeeId: string; status: keyof typeof taskStatus; isUnavailable: boolean }[]
    }[]
  }
  myTasks: { id: string; status: keyof typeof taskStatus; comment: string | null; decisionAtUtc: string | null }[]
  timeline: { id: string; eventType: string; occurredAtUtc: string; levelNumber: number | null }[]
}

export const inboxApi = {
  list: (history: boolean, offset: number, limit: number, signal?: AbortSignal) =>
    apiRequest<InboxPage>(root + "?" + new URLSearchParams({ history: String(history), offset: String(offset), limit: String(limit) }),
      { signal }),
  details: (companyId: string, requestId: string, signal?: AbortSignal) =>
    apiRequest<InboxRequest>(root + "/" + companyId + "/" + requestId, { signal, ...workflowReadScope(companyId) }),
  decide: (companyId: string, requestId: string, taskId: string, decision: 1 | 2, comment: string) => {
    if (companyContext.writeId !== companyId) throw new Error("Choose this task’s company for changes in the company selector.")
    return apiRequest(root + "/" + companyId + "/" + requestId + "/tasks/" + taskId + "/decision",
      { companyId, method: "POST", body: { decision, comment: comment.trim() || null } })
  },
}
