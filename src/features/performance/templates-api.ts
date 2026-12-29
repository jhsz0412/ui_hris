import { apiRequest } from "@/services/api-client"

export type PerformanceChoice = { id: string; name: string }
export type EvaluationType = PerformanceChoice & { code: string; rowVersion: string }
export type RatingLevel = { value: number; label: string; description: string | null }
export type RatingThreshold = { minimum: number; label: string }
export type Ratings = { levels: RatingLevel[]; thresholds: RatingThreshold[] }
export type RatingScale = EvaluationType & { ratings: Ratings }
export type Criterion = {
  name: string
  kind: number
  instructions: string | null
  expectations: string
  weight: number
  requiresRemarks: boolean
}
export type Category = { name: string; weight: number; criteria: Criterion[] }
export type TemplateDefinition = {
  name: string
  description: string | null
  evaluationTypeId: string
  ratingScaleId: string
  departmentId: string | null
  positionId: string | null
  employmentTypeId: string | null
  requiresSelfAssessment: boolean
  requiresFinalReview: boolean
  requiresCentralApproval?: boolean
  categories: Category[]
}
export type EvaluationTemplate = {
  id: string
  code: string
  status: number
  publishedRevision: number
  definition: TemplateDefinition
  rowVersion: string
}
export type TemplateRevision = {
  number: number
  definition: TemplateDefinition
  evaluationTypeName: string
  ratingScaleName: string
  ratings: Ratings
  publishedAtUtc: string
}
export type Applicability = {
  departments: PerformanceChoice[]
  positions: PerformanceChoice[]
  employmentTypes: PerformanceChoice[]
  assignments: { departmentId: string; positionId: string }[]
}

const root = "/api/performance/templates"

const read = <T>(companyId: string, path: string, signal: AbortSignal) =>
  apiRequest<T>(root + path, { companyId, companyIds: [companyId], signal })

const save = <T>(companyId: string, path: string, id: string | undefined, body: object) =>
  apiRequest<T>(root + path + (id ? "/" + id : ""), { companyId, method: id ? "PUT" : "POST", body })

export const templatesApi = {
  templates: (id: string, signal: AbortSignal) => read<EvaluationTemplate[]>(id, "", signal),
  types: (id: string, signal: AbortSignal) => read<EvaluationType[]>(id, "/types", signal),
  scales: (id: string, signal: AbortSignal) => read<RatingScale[]>(id, "/scales", signal),
  options: (id: string, signal: AbortSignal) => read<Applicability>(id, "/options", signal),
  revisions: (company: string, template: string, signal: AbortSignal) =>
    read<TemplateRevision[]>(company, "/" + template + "/revisions", signal),
  saveTemplate: (company: string, code: string, definition: TemplateDefinition, template?: EvaluationTemplate) =>
    save<EvaluationTemplate>(company, "", template?.id, { code, definition, rowVersion: template?.rowVersion }),
  saveType: (company: string, code: string, name: string, type?: EvaluationType) =>
    save<EvaluationType>(company, "/types", type?.id, { code, name, rowVersion: type?.rowVersion }),
  saveScale: (company: string, code: string, name: string, ratings: Ratings, scale?: RatingScale) =>
    save<RatingScale>(company, "/scales", scale?.id, { code, name, ratings, rowVersion: scale?.rowVersion }),
  changeStatus: (companyId: string, template: EvaluationTemplate, action: "publish" | "deactivate") =>
    apiRequest<EvaluationTemplate>(root + "/" + template.id + "/" + action, {
      companyId, method: "POST", body: { rowVersion: template.rowVersion },
    }),
}
