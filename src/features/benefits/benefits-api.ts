import { apiBlobRequest, apiRequest } from "@/services/api-client"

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
  requestRules?: BenefitRequestRules | null
  currency?: string
  renewalFrequency?: number
  allowsContinuation?: boolean
  allowsPerformanceReference?: boolean
  allowsConcurrentCoverage?: boolean
  allowedDependentRelationships?: string[] | null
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

export type BenefitDependent = {
  id: string
  fullName: string
  relationship: string
  dateOfBirth: string | null
  sexCode: string | null
  isDependent: boolean
}
export type BenefitEnrollmentDependent = {
  id: string
  organizationDependentId: string
  fullName: string
  relationship: string
  dateOfBirth: string | null
  sexCode: string | null
  additionalPremiumAmount: number
  verificationStatus: number
  documentReference: string | null
  notes: string | null
  verifiedAtUtc: string | null
  verifiedByUserId: string | null
  coverageStartDate?: string | null
  coverageEndDate?: string | null
  coverageLimit?: number | null
  rowVersion: string
}
export type BenefitEnrollment = {
  id: string
  employeeId: string
  employeeName: string
  employeeNumber: string
  planId: string
  planCode: string
  planName: string
  planRevisionId: string
  planRevisionNumber: number
  categoryName: string
  benefitTypeName: string
  administrationMethod: number
  providerName: string | null
  status: number
  coverageStartDate: string
  coverageEndDate: string | null
  providerReference: string | null
  premiumArrangement: number
  currency?: string
  employeePremiumAmount: number
  employerPremiumAmount: number
  renewalDue?: string | null
  dependents: BenefitEnrollmentDependent[]
  dependentDetailsAvailable?: boolean
  createdAtUtc: string
  updatedAtUtc: string | null
  rowVersion: string
}
export type BenefitEnrollmentHistory = {
  id: string
  action: string
  fromStatus: number | null
  toStatus: number | null
  reason: string | null
  details: string | null
  actorUserId: string | null
  occurredAtUtc: string
}
export type BenefitEnrollmentDependentSelection = {
  dependentId: string
  additionalPremiumAmount: number
  documentReference: string | null
  coverageStartDate?: string | null
  coverageEndDate?: string | null
  coverageLimit?: number | null
}
export type BenefitEnrollmentInput = {
  employeeId: string
  planId: string
  coverageStartDate: string
  coverageEndDate: string | null
  providerReference: string | null
  premiumArrangement: number
  employeePremiumAmount: number
  employerPremiumAmount: number
  dependents: BenefitEnrollmentDependentSelection[]
}
export type BenefitEnrollmentUpdateInput = Omit<BenefitEnrollmentInput, "employeeId" | "planId" | "dependents"> & {
  rowVersion: string
}
export type BenefitBulkEnrollmentInput = {
  planId: string
  employeeIds: string[]
  coverageStartDate: string
  coverageEndDate: string | null
  providerReference: string | null
  premiumArrangement: number
  employeePremiumAmount: number
  employerPremiumAmount: number
}
export type BenefitEnrollmentBulkResult = {
  enrolled: BenefitEnrollment[]
  failures: { employeeId: string; employeeName: string | null; message: string }[]
}

export const PLAN_STATUS_LABELS = ["", "Draft", "Published", "Inactive"]
export const ENROLLMENT_STATUSES: Record<number, string> = {
  1: "Pending",
  2: "Active",
  3: "Suspended",
  4: "Expired",
  5: "Terminated",
  6: "Cancelled",
}
export const PREMIUM_ARRANGEMENTS: Record<number, string> = {
  1: "Employer paid",
  2: "Shared",
  3: "Employee paid",
}
export const ADMINISTRATION_METHODS: Record<number, string> = {
  1: "Employer administered",
  2: "Provider administered",
  3: "Government statutory",
  4: "Reimbursement",
  5: "Cash allowance",
  6: "Non-monetary benefit",
  7: "Membership tracking",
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
  3: "Percentage of premium",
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

export type BenefitEntitlementInput = {
  enrollmentId: string
  code: string
  name: string
  unit: number
  periodType: number
  periodAmount: number
  effectiveFrom: string
  effectiveTo: string
  prorateByDays: boolean
  allowsCarryover: boolean
  maxCarryoverAmount: number
  carryoverExpiryDays: number | null
}

export type BenefitEntitlement = BenefitEntitlementInput & {
  id: string
  currency?: string
  administrationMethod?: number
  employeeName: string
  planName: string
  isActive: boolean
  totalAvailable: number
  totalReserved: number
  totalUtilized: number
  periods: {
    id: string
    periodStartDate: string
    periodEndDate: string
    status: number
    grantedAmount: number
    carryoverAmount: number
    expiredAmount: number
    availableAmount: number
    reservedAmount: number
    utilizedAmount: number
  }[]
}

export type BenefitLedgerEntry = {
  id: string
  entryType: number
  amount: number
  effectiveDate: string
  sourceReference: string | null
  reason: string | null
}

export type BenefitRequestRules = {
  submissionDeadlineDays: number | null
  requiresEvidence: boolean
  requiresEntitlement: boolean
  requiresCoverage: boolean
}

export type BenefitRequestInput = {
  employeeId: string
  planId: string
  kind: number
  occurrenceDate: string
  enrollmentId: string | null
  dependentId: string | null
  entitlementId: string | null
  amount: number | null
  reason: string
  remarks: string | null
  receiptReference: string | null
  documentId: string | null
  documentVersionId: string | null
  rowVersion?: string
}

export type BenefitRequest = Omit<BenefitRequestInput, "amount" | "reason" | "rowVersion"> & {
  id: string
  planName: string
  status: number
  utilizationStatus: number
  settlementStatus: number
  requestedAmount: number | null
  approvedAmount: number | null
  requiresApproval: boolean
  approvalId: string | null
  reason: string | null
  decisionReason: string | null
  settlementReference: string | null
  createdAtUtc: string
  submittedAtUtc: string | null
  cancellationPending: boolean
  rowVersion: string
}

export type BenefitEvidence = { documentId: string; versionId: string; fileName: string }
export type BenefitRequestEvent = { action: string; status: number; occurredAtUtc: string }
export type BenefitCoverageReview = {
  asOf: string
  coverage: { enrollmentId: string; employeeId: string; employeeName: string; planName: string; coverageEnd: string | null;
    renewalDue: string | null; status: number; reasons: string[]; outstandingRequests: number }[]
  enrollmentCandidates: { employeeId: string; employeeName: string; employmentStart: string;
    eligiblePlans: string[]; statutoryVerificationDue: boolean }[]
}
export type BenefitLifecycleReference = { kind: string; id: string; label: string; effectiveDate: string | null }
export type BenefitOverview = {
  asOf: string
  from: string
  to: string
  activePlans: number
  activeEnrollments: number
  eligibleAwaitingEnrollment: number
  pendingRequests: number
  approvedUnsettled: number
  expiringCoverage: number
  departments: BenefitChoice[]
  configuredPremiums: { currency: string; employerCommitment: number; employeeCommitment: number }[]
  utilization: { category: string; department: string; month: string; unit: string; amount: number }[]
  confirmedSettlements: { currency: string; confirmedAmount: number }[]
}
export type BenefitHandoff = {
  id: string
  sourceId: string
  kind: number
  version: number
  schemaVersion: number
  reconciliationStatus: string
  settlementReference: string | null
  terms: {
    employeeId: string
    effectiveFrom: string
    effectiveTo: string | null
    currency: string
    amount: number | null
    employeePremium: number
    employerPremium: number
  }
}
export const REQUEST_TYPES = ["", "Enrollment", "Dependent coverage", "Benefit application", "Reimbursement", "Financial assistance"]
export const REQUEST_STATUSES = ["", "Draft", "Submitted", "Under approval", "Returned", "Approved", "Rejected", "Withdrawn", "Cancelled"]
export const SETTLEMENT_STATUSES = ["Not applicable", "Pending settlement", "Confirmed"]

export type MyBenefits = {
  employeeId: string
  employeeName: string
  today: string
  plans: BenefitEligiblePlan[]
  enrollments: BenefitEnrollment[]
  entitlements: BenefitEntitlement[]
  memberships: BenefitStatutoryMembership[]
  dependents: BenefitDependent[]
  requests: BenefitRequest[]
}

const read = <T>(companyId: string, path: string, signal: AbortSignal) =>
  apiRequest<T>(root + path, { companyId, companyIds: [companyId], signal })

const save = <T>(companyId: string, path: string, id: string | undefined, body: object) =>
  apiRequest<T>(root + path + (id ? "/" + id : ""), { companyId, method: id ? "PUT" : "POST", body })

export const benefitsApi = {
  overview: (companyId: string, filters: Record<string, string>, signal: AbortSignal) =>
    read<BenefitOverview>(companyId, "/overview?" + new URLSearchParams(filters), signal),
  handoffs: (companyId: string, signal: AbortSignal) => read<BenefitHandoff[]>(companyId, "/handoffs", signal),
  prepareHandoff: (companyId: string, kind: number, sourceId: string) =>
    save<string>(companyId, "/handoffs", undefined, { kind, sourceId }),
  exportHandoffs: (companyId: string) => apiBlobRequest(root + "/handoffs/export", undefined, companyId),
  coverageReview: (companyId: string, days: number, signal: AbortSignal) =>
    read<BenefitCoverageReview>(companyId, "/coverage-review?withinDays=" + days, signal),
  lifecycleReferences: (companyId: string, employee: string, enrollmentId: string | undefined, signal: AbortSignal) =>
    read<BenefitLifecycleReference[]>(companyId, "/coverage-review/employees/" + employee + "/references" +
      (enrollmentId ? "?enrollmentId=" + enrollmentId : ""), signal),
  recordCoverageReview: (companyId: string, id: string,
    body: { operationId: string; rowVersion: string; reason: string; performanceResultId: string | null }) =>
    save<BenefitEnrollmentHistory>(companyId, "/coverage-review/" + id + "/review", undefined, body),
  mine: (companyId: string, signal: AbortSignal) => read<MyBenefits>(companyId, "/mine", signal),
  myEvidence: (companyId: string, signal: AbortSignal) => read<BenefitEvidence[]>(companyId, "/mine/evidence", signal),
  myEnrollmentHistory: (companyId: string, id: string, signal: AbortSignal) =>
    read<BenefitEnrollmentHistory[]>(companyId, "/mine/enrollments/" + id + "/history", signal),
  requests: (companyId: string, signal: AbortSignal, employeeId?: string) =>
    read<BenefitRequest[]>(companyId, "/requests" + (employeeId ? "?employeeId=" + employeeId : ""), signal),
  requestHistory: (companyId: string, id: string, signal: AbortSignal, self = false) =>
    read<BenefitRequestEvent[]>(companyId, (self ? "/mine" : "") + "/requests/" + id + "/history", signal),
  requestEvidence: (companyId: string, employeeId: string, signal: AbortSignal) =>
    read<BenefitEvidence[]>(companyId, "/requests/evidence/" + employeeId, signal),
  saveRequest: (companyId: string, id: string, input: BenefitRequestInput, create: boolean, self = false) =>
    apiRequest<BenefitRequest>(root + (self ? "/mine" : "") + "/requests/" + id + (create ? "/draft" : ""), {
      companyId, method: "PUT", body: input,
    }),
  changeRequest: (companyId: string, id: string, action: string, body: object, self = false) =>
    save<BenefitRequest>(companyId, (self ? "/mine" : "") + "/requests/" + id + "/" + action, undefined, body),
  entitlements: (companyId: string, signal: AbortSignal, employeeId?: string) =>
    read<BenefitEntitlement[]>(companyId, "/entitlements" + (employeeId ? "?employeeId=" + employeeId : ""), signal),
  entitlementLedger: (companyId: string, id: string, signal: AbortSignal) =>
    read<BenefitLedgerEntry[]>(companyId, "/entitlements/" + id + "/ledger", signal),
  createEntitlement: (companyId: string, input: BenefitEntitlementInput) =>
    save<BenefitEntitlement>(companyId, "/entitlements", undefined, input),
  adjustEntitlement: (companyId: string, id: string,
    input: { amount: number; reason: string; idempotencyKey: string }) =>
    save<BenefitLedgerEntry>(companyId, "/entitlements/" + id + "/adjustments", undefined, input),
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
  revealMembership: (companyId: string, membershipId: string) =>
    save<{ number: string }>(companyId, "/memberships/" + membershipId + "/reveal", undefined, {}),
  createMembership: (companyId: string, employeeId: string, program: number) =>
    apiRequest<BenefitStatutoryMembership>(root + "/memberships", {
      companyId, method: "POST", body: { employeeId, program },
    }),
  updateMembership: (companyId: string, id: string, input: BenefitStatutoryMembershipUpdate) =>
    apiRequest<BenefitStatutoryMembership>(root + "/memberships/" + id, {
      companyId, method: "PUT", body: input,
    }),
  enrollments: (companyId: string, signal: AbortSignal, employeeId?: string) =>
    read<BenefitEnrollment[]>(companyId, "/enrollments" + (employeeId ? "?employeeId=" + employeeId : ""), signal),
  enrollmentHistory: (companyId: string, id: string, signal: AbortSignal) =>
    read<BenefitEnrollmentHistory[]>(companyId, "/enrollments/" + id + "/history", signal),
  enrollmentDependents: (companyId: string, employeeId: string, signal: AbortSignal) =>
    read<BenefitDependent[]>(companyId, "/enrollments/dependents/" + employeeId, signal),
  createEnrollment: (companyId: string, input: BenefitEnrollmentInput) =>
    apiRequest<BenefitEnrollment>(root + "/enrollments", { companyId, method: "POST", body: input }),
  bulkEnroll: (companyId: string, input: BenefitBulkEnrollmentInput) =>
    apiRequest<BenefitEnrollmentBulkResult>(root + "/enrollments/bulk", {
      companyId, method: "POST", body: input,
    }),
  updateEnrollment: (companyId: string, id: string, input: BenefitEnrollmentUpdateInput) =>
    apiRequest<BenefitEnrollment>(root + "/enrollments/" + id, { companyId, method: "PUT", body: input }),
  enrollmentAction: (companyId: string, id: string, action: string,
    input: { rowVersion: string; reason?: string | null; effectiveDate?: string | null; operationId?: string }) =>
    apiRequest<BenefitEnrollment>(root + "/enrollments/" + id + "/" + action, {
      companyId, method: "POST", body: input,
    }),
  addEnrollmentDependent: (companyId: string, id: string,
    input: { dependentId: string; additionalPremiumAmount: number; documentReference: string | null;
      coverageStartDate?: string | null; coverageEndDate?: string | null; coverageLimit?: number | null }) =>
    apiRequest<BenefitEnrollmentDependent>(root + "/enrollments/" + id + "/dependents", {
      companyId, method: "POST", body: input,
    }),
  updateEnrollmentDependent: (companyId: string, id: string, dependentId: string,
    input: { additionalPremiumAmount: number; documentReference: string | null; verificationStatus: number;
      notes: string | null; rowVersion: string; updateCoverage?: boolean; coverageStartDate?: string | null;
      coverageEndDate?: string | null; coverageLimit?: number | null }) =>
    apiRequest<BenefitEnrollmentDependent>(root + "/enrollments/" + id + "/dependents/" + dependentId, {
      companyId, method: "PUT", body: input,
    }),
}
