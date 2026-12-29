import { apiRequest } from "@/services/api-client"
import type { Score } from "./supervisor-review-api"
import type { RatingLevel } from "./templates-api"

export type FinalResult = {
  id: string; version: number; status: number; supervisorRating: number; rating: number; classification: string
  comments: string | null; adjustmentReason: string | null; amendmentReason: string | null; approvalId: string | null
  approvalMessage: string | null; returnReason: string | null; returnPending: boolean
  disagreed: boolean | null; acknowledgmentComment: string | null; rowVersion: string
}
export type FinalReview = {
  status: number; evaluationVersion: string; requiresApproval: boolean; requiresComments: boolean; deadline: string; levels: RatingLevel[]
  supervisorScore: Score | null; canStart: boolean; canAmend: boolean; versions: FinalResult[]
}
export type FinalInput = {
  evaluationVersion: string; adjustment: number | null; adjustmentReason: string | null; comments: string; amendmentReason: string | null
}
export type ReleasedResult = {
  id: string; version: number; rating: number; classification: string; comments: string | null
  releasedAtUtc: string; acknowledgedAtUtc: string | null; disagreed: boolean | null; acknowledgmentComment: string | null
  canAcknowledge: boolean; rowVersion: string
}
export type FinalAction = "release" | "complete" | "retry" | "return"

const review = (id: string) => "/api/performance/evaluations/" + id + "/final-review"
const released = (id: string) => "/api/performance/mine/" + id + "/results"
const read = <T>(companyId: string, path: string, signal: AbortSignal) =>
  apiRequest<T>(path, { companyId, companyIds: [companyId], signal })
const send = (companyId: string, path: string, body: object) => apiRequest<string>(path, { companyId, method: "POST", body })

export const finalApi = {
  review: (company: string, id: string, signal: AbortSignal) => read<FinalReview>(company, review(id), signal),
  start: (company: string, id: string, input: FinalInput) => send(company, review(id), input),
  command: (company: string, id: string, result: FinalResult, action: FinalAction, reason?: string) =>
    send(company, review(id) + "/" + result.id + "/commands", { action, reason, rowVersion: result.rowVersion }),
  results: (company: string, id: string, signal: AbortSignal) => read<ReleasedResult[]>(company, released(id), signal),
  acknowledge: (company: string, id: string, result: ReleasedResult, disagreed: boolean, comment: string) =>
    send(company, released(id) + "/" + result.id + "/acknowledgment", { disagreed, comment, rowVersion: result.rowVersion }),
}
