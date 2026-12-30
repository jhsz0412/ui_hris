import { apiRequest } from "@/services/api-client"

export type BenefitCategory = {
  id: string
  code: string
  name: string
  description: string | null
  sortOrder: number
  isActive: boolean
  rowVersion: string
}
export type BenefitType = {
  id: string
  code: string
  name: string
  administrationMethod: number
  description: string | null
  isActive: boolean
  rowVersion: string
}
export type BenefitProvider = {
  id: string
  code: string
  name: string
  kind: number
  contactPerson: string | null
  email: string | null
  phone: string | null
  address: string | null
  notes: string | null
  isActive: boolean
  rowVersion: string
}
export type BenefitContributionRule = { type: number; value: number }
export type BenefitPlanDefinition = {
  name: string
  description: string | null
  categoryId: string
  benefitTypeId: string
  providerId: string | null
  effectiveFrom: string
  effectiveTo: string | null
  coverageAmount: number
  coveragePercentage: number | null
  employeeContribution: BenefitContributionRule
  employerContribution: BenefitContributionRule
  allowsDependents: boolean
  maxDependents: number | null
  requiresApproval: boolean
  policyReference: string | null
  notes: string | null
}
export type BenefitPlan = {
  id: string
  code: string
  status: number
  publishedRevision: number
  definition: BenefitPlanDefinition
  rowVersion: string
}
export type BenefitPlanRevision = {
  number: number
  definition: BenefitPlanDefinition
  categoryName: string
  benefitTypeName: string
  administrationMethod: number
  providerName: string | null
  publishedAtUtc: string
}
export type BenefitPlanOptions = {
  categories: BenefitCategory[]
  types: BenefitType[]
  providers: BenefitProvider[]
}

export const PLAN_STATUS_LABELS = ["", "Draft", "Published", "Inactive"]
export const ADMINISTRATION_METHODS: Record<number, string> = {
  1: "Employer administered",
  2: "Provider administered",
  3: "Government statutory",
  4: "Reimbursement",
  5: "Cash allowance",
}
export const PROVIDER_KINDS: Record<number, string> = {
  1: "HMO",
  2: "Insurance",
  3: "Government",
  4: "Third party",
  5: "Other",
}
export const CONTRIBUTION_TYPES: Record<number, string> = {
  0: "None",
  1: "Fixed amount",
  2: "Percentage of basic salary",
}

const root = "/api/benefits"

const read = <T>(companyId: string, path: string, signal: AbortSignal) =>
  apiRequest<T>(root + path, { companyId, companyIds: [companyId], signal })

const save = <T>(companyId: string, path: string, id: string | undefined, body: object) =>
  apiRequest<T>(root + path + (id ? "/" + id : ""), { companyId, method: id ? "PUT" : "POST", body })

export const benefitsApi = {
  plans: (companyId: string, signal: AbortSignal) => read<BenefitPlan[]>(companyId, "/plans", signal),
  planOptions: (companyId: string, signal: AbortSignal) =>
    read<BenefitPlanOptions>(companyId, "/plans/options", signal),
  revisions: (companyId: string, planId: string, signal: AbortSignal) =>
    read<BenefitPlanRevision[]>(companyId, "/plans/" + planId + "/revisions", signal),
  savePlan: (companyId: string, code: string, definition: BenefitPlanDefinition, plan?: BenefitPlan) =>
    save<BenefitPlan>(companyId, "/plans", plan?.id, { code, definition, rowVersion: plan?.rowVersion }),
  changePlanStatus: (companyId: string, plan: BenefitPlan, action: "publish" | "deactivate") =>
    apiRequest<BenefitPlan>(root + "/plans/" + plan.id + "/" + action, {
      companyId, method: "POST", body: { rowVersion: plan.rowVersion },
    }),
  categories: (companyId: string, signal: AbortSignal) =>
    read<BenefitCategory[]>(companyId, "/categories", signal),
  saveCategory: (companyId: string, input: Omit<BenefitCategory, "id" | "rowVersion">, category?: BenefitCategory) =>
    save<BenefitCategory>(companyId, "/categories", category?.id, { ...input, rowVersion: category?.rowVersion }),
  types: (companyId: string, signal: AbortSignal) => read<BenefitType[]>(companyId, "/types", signal),
  saveType: (companyId: string, input: Omit<BenefitType, "id" | "rowVersion">, type?: BenefitType) =>
    save<BenefitType>(companyId, "/types", type?.id, { ...input, rowVersion: type?.rowVersion }),
  providers: (companyId: string, signal: AbortSignal) =>
    read<BenefitProvider[]>(companyId, "/providers", signal),
  saveProvider: (companyId: string, input: Omit<BenefitProvider, "id" | "rowVersion">, provider?: BenefitProvider) =>
    save<BenefitProvider>(companyId, "/providers", provider?.id, { ...input, rowVersion: provider?.rowVersion }),
}
