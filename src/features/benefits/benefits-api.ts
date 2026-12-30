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
export type BenefitEligibilityRules = {
  departmentIds: string[]
  positionIds: string[]
  employmentTypeIds: string[]
  employmentStatusIds: string[]
  minimumTenureDays: number
  requiresRegularization: boolean
  waitingPeriodDays: number
}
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
  eligibility?: BenefitEligibilityRules | null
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
export type BenefitChoice = { id: string; name: string; code: string | null }
export type BenefitDirectoryOptions = {
  departments: BenefitChoice[]
  positions: BenefitChoice[]
  employmentTypes: BenefitChoice[]
  employmentStatuses: BenefitChoice[]
}
export type BenefitEmployment = {
  employeeId: string
  companyId: string
  employeeNumber: string
  fullName: string
  departmentId: string
  departmentName: string
  positionId: string
  positionName: string
  employmentTypeId: string
  employmentTypeCode: string
  employmentTypeName: string
  employmentStatusId: string
  employmentStatusName: string
  statusAllowsAccess: boolean
  originalHireDate: string
  currentEmploymentStartDate: string
  regularizationDate: string | null
  isArchived: boolean
  separationDate: string | null
}
export type BenefitEligibilityResult = {
  eligible: boolean
  reasons: string[]
  eligibleDate: string | null
  earliestCoverageDate: string | null
  waitingPeriodDays: number
  exceptionApplied: string | null
}
export type BenefitEligibilityPreviewItem = {
  employment: BenefitEmployment
  result: BenefitEligibilityResult
}
export type BenefitEligibilityPreview = {
  planId: string
  planCode: string
  planName: string
  planStatus: number
  asOf: string
  waitingPeriodDays: number
  items: BenefitEligibilityPreviewItem[]
}
export type BenefitEligiblePlan = {
  plan: BenefitPlan
  eligibility: BenefitEligibilityResult
}
export type BenefitEligibilityException = {
  id: string
  planId: string
  employeeId: string
  employeeName: string
  employeeNumber: string
  exceptionType: number
  effectiveFrom: string
  effectiveTo: string | null
  reason: string
  isActive: boolean
  createdAtUtc: string
  updatedAtUtc: string | null
  rowVersion: string
}
export type BenefitEligibilityExceptionInput = {
  employeeId: string
  exceptionType: number
  effectiveFrom: string
  effectiveTo: string | null
  reason: string
  isActive: boolean
}
export type BenefitStatutoryMembership = {
  id: string
  employeeId: string
  employeeName: string
  employeeNumber: string
  program: number
  governmentIdentificationId: string | null
  governmentIdNumber: string | null
  governmentIdMasked: string | null
  governmentIdExpiry: string | null
  verificationStatus: number
  registrationReference: string | null
  registrationDate: string | null
  employerCoverageContext: string | null
  documentReference: string | null
  notes: string | null
  verifiedAtUtc: string | null
  verifiedByUserId: string | null
  rowVersion: string
}
export type BenefitStatutoryMembershipUpdate = {
  verificationStatus: number
  registrationReference: string | null
  registrationDate: string | null
  employerCoverageContext: string | null
  documentReference: string | null
  notes: string | null
  rowVersion: string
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
export const EXCEPTION_TYPES: Record<number, string> = {
  1: "Allow",
  2: "Deny",
}
export const STATUTORY_PROGRAMS: Record<number, string> = {
  1: "SSS",
  2: "PhilHealth",
  3: "Pag-IBIG",
  4: "ECC",
}
export const VERIFICATION_STATUSES: Record<number, string> = {
  1: "Unverified",
  2: "Pending",
  3: "Verified",
  4: "Needs correction",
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
  eligibilityOptions: (companyId: string, signal: AbortSignal) =>
    read<BenefitDirectoryOptions>(companyId, "/eligibility/options", signal),
  eligibilityEmployees: (companyId: string, signal: AbortSignal) =>
    read<BenefitEmployment[]>(companyId, "/eligibility/employees", signal),
  preview: (companyId: string, planId: string, asOf: string, signal: AbortSignal) =>
    read<BenefitEligibilityPreview>(companyId, "/plans/" + planId + "/preview?asOf=" + encodeURIComponent(asOf), signal),
  eligiblePlans: (companyId: string, employeeId: string, signal: AbortSignal) =>
    read<BenefitEligiblePlan[]>(companyId, "/eligibility/employees/" + employeeId, signal),
  exceptions: (companyId: string, planId: string, signal: AbortSignal) =>
    read<BenefitEligibilityException[]>(companyId, "/plans/" + planId + "/exceptions", signal),
  saveException: (companyId: string, planId: string, input: BenefitEligibilityExceptionInput,
    exception?: BenefitEligibilityException) =>
    save<BenefitEligibilityException>(companyId, "/plans/" + planId + "/exceptions", exception?.id,
      { ...input, rowVersion: exception?.rowVersion }),
  memberships: (companyId: string, employeeId: string | undefined, signal: AbortSignal) =>
    read<BenefitStatutoryMembership[]>(companyId,
      "/memberships" + (employeeId ? "?employeeId=" + employeeId : ""), signal),
  createMembership: (companyId: string, employeeId: string, program: number) =>
    apiRequest<BenefitStatutoryMembership>(root + "/memberships", {
      companyId, method: "POST", body: { employeeId, program },
    }),
  updateMembership: (companyId: string, id: string, input: BenefitStatutoryMembershipUpdate) =>
    apiRequest<BenefitStatutoryMembership>(root + "/memberships/" + id, {
      companyId, method: "PUT", body: input,
    }),
}
