import { apiRequest } from "@/services/api-client"

export const referenceKinds = {
  Source: "Recruitment sources",
  RequestReason: "Request reasons",
  Priority: "Priorities",
  Stage: "Recruitment stages",
  RejectionReason: "Rejection reasons",
  WithdrawalReason: "Withdrawal reasons",
  InterviewType: "Interview types",
  AssessmentType: "Assessment types",
  OfferDeclineReason: "Offer decline reasons",
  TalentPoolCategory: "Talent pool categories",
  VerificationType: "Verification types",
} as const

export type ReferenceKind = keyof typeof referenceKinds
export type Setting = {
  code: string
  name: string
  description: string | null
  isActive: boolean
}
type Stored = { id: string; rowVersion: string }
export type Reference = Setting & Stored & { sortOrder: number }
export type Pipeline = Setting & Stored & {
  stageIds: string[]
  revision: number
  requiresFinalSelectionApproval: boolean
  requiresOfferApproval: boolean
}

const root = "/api/recruitment/settings"

export const recruitmentSettingsApi = {
  references: (companyId: string, kind: ReferenceKind, signal: AbortSignal) =>
    apiRequest<Reference[]>(`${root}/references/${kind}`, { companyId, companyIds: [companyId], signal }),
  pipelines: (companyId: string, signal: AbortSignal) =>
    apiRequest<Pipeline[]>(`${root}/pipelines`, { companyId, companyIds: [companyId], signal }),
  saveReference: (companyId: string, kind: ReferenceKind, body: Setting & { sortOrder: number }, current?: Reference) =>
    apiRequest<Reference>(`${root}/references/${kind}${current ? `/${current.id}` : ""}`, {
      method: current ? "PUT" : "POST", companyId, body: { ...body, rowVersion: current?.rowVersion },
    }),
  savePipeline: (companyId: string, body: Setting & {
    stageIds: string[]
    requiresFinalSelectionApproval: boolean
    requiresOfferApproval: boolean
  }, current?: Pipeline) =>
    apiRequest<Pipeline>(`${root}/pipelines${current ? `/${current.id}` : ""}`, {
      method: current ? "PUT" : "POST", companyId, body: { ...body, rowVersion: current?.rowVersion },
    }),
}
