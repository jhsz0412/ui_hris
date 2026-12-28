import { apiRequest } from "@/services/api-client"
import type { Option } from "./manpower-api"

export type PipelineRow = {
  id: string
  number: string
  candidateId: string
  candidateName: string
  vacancyId: string
  vacancyTitle: string
  recruiterId: string | null
  recruiterName: string | null
  stageId: string
  stage: string
  outcome: string | null
  stageEnteredAtUtc: string
  stageDays: number
  overdue: boolean
  nextStageId: string | null
  nextStage: string | null
  rowVersion: string
}

export type ScreeningAnswer = { questionId: string; answer: string | null }
export type ScreeningQuestion = { id: string; prompt: string; required: boolean }
export type ScreeningSnapshot = { questions: ScreeningQuestion[]; criteria: string[]; answers: ScreeningAnswer[] }
export type PipelineActivity = {
  id: string
  action: string
  fromStageId: string | null
  toStageId: string | null
  outcome: string | null
  reasonId: string | null
  recruiterId: string | null
  note: string | null
  userId: string
  occurredAtUtc: string
}
export type PipelineDetail = {
  application: PipelineRow
  stages: { stageId: string; code: string; name: string; position: number; targetDays: number | null }[]
  screening: ScreeningSnapshot
  recommendation: string | null
  activity: PipelineActivity[]
}
export type PipelineOptions = {
  vacancies: Option[]
  recruiters: Option[]
  stages: Option[]
  sources: Option[]
  rejectionReasons: Option[]
  withdrawalReasons: Option[]
  canManageCompany: boolean
}
export type ScreeningConfig = {
  questions: ScreeningQuestion[]
  criteria: string[]
  stageTargetDays: number
  allowReapplication: boolean
  rowVersion: string | null
}

export function pipelineApi(companyId: string) {
  const root = "/api/recruitment/pipeline"
  const read = (signal?: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
  return {
    list: (filters: Record<string, string | boolean>, signal: AbortSignal) => {
      const query = new URLSearchParams(Object.entries(filters)
        .filter(([, value]) => value !== "")
        .map(([name, value]) => [name, String(value)]))
      return apiRequest<PipelineRow[]>(`${root}?${query}`, read(signal))
    },
    options: (signal: AbortSignal) => apiRequest<PipelineOptions>(`${root}/options`, read(signal)),
    get: (id: string, signal: AbortSignal) => apiRequest<PipelineDetail>(`${root}/${id}`, read(signal)),
    transition: (id: string, body: {
      stageId?: string | null
      outcome?: "Rejected" | "Withdrawn" | null
      reasonId?: string | null
      note?: string | null
      rowVersion: string
    }) => apiRequest<void>(`${root}/${id}/transition`, { method: "PUT", companyId, body }),
    review: (id: string, body: {
      recommendation: string
      answers: ScreeningAnswer[]
      note: string
      rowVersion: string
    }) => apiRequest<void>(`${root}/${id}/screening`, { method: "POST", companyId, body }),
    assign: (id: string, recruiterId: string | null, rowVersion: string) =>
      apiRequest<void>(`${root}/${id}/recruiter`, { method: "PUT", companyId, body: { recruiterId, rowVersion } }),
    screening: (vacancyId: string, signal: AbortSignal) =>
      apiRequest<ScreeningConfig>(`${root}/vacancies/${vacancyId}/screening`, read(signal)),
    saveScreening: (vacancyId: string, body: ScreeningConfig) =>
      apiRequest<ScreeningConfig>(`${root}/vacancies/${vacancyId}/screening`, { method: "PUT", companyId, body }),
  }
}
