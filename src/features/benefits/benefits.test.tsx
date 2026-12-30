import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import EmployeeBenefitsPage from "./EmployeeBenefitsPage"
import BenefitRequestsPage from "./BenefitRequestsPage"
import BenefitsOverviewPage from "./BenefitsOverviewPage"
import { EntitlementsSection } from "./EntitlementsSection"
import PlansPage from "./PlansPage"
import MyBenefitsPage from "./MyBenefitsPage"
import ProvidersPage from "./ProvidersPage"
import {
  benefitsApi,
  type BenefitCategory,
  type BenefitDependent,
  type BenefitDirectoryOptions,
  type BenefitEligibilityPreview,
  type BenefitEmployment,
  type BenefitEnrollment,
  type BenefitEnrollmentDependent,
  type BenefitEnrollmentHistory,
  type BenefitEntitlement,
  type BenefitPlan,
  type BenefitPlanOptions,
  type BenefitProvider,
  type BenefitRequest,
  type BenefitStatutoryMembership,
  type BenefitType,
} from "./benefits-api"

const permissionState = vi.hoisted(() => ({ denied: new Set<string>() }))
vi.mock("@/features/auth/hooks/use-account", () => ({
  usePermission: (permission: string) => !permissionState.denied.has(permission),
}))
vi.mock("@/services/company-context", () => ({
  useCompanyIds: () => ["company"],
  useWriteCompanyId: () => "company",
  useCompanyGeneration: () => 0,
}))
afterEach(() => {
  vi.restoreAllMocks()
  permissionState.denied.clear()
})
beforeEach(() => {
  permissionState.denied.clear()
  vi.spyOn(benefitsApi, "entitlements").mockResolvedValue([])
  vi.spyOn(benefitsApi, "coverageReview").mockResolvedValue({ asOf: "2026-01-01", coverage: [], enrollmentCandidates: [] })
})

const version = "AAAAAAAAAAAAAAAAAAAAAA=="
const category: BenefitCategory = {
  id: "category", code: "HEALTH-MEDICAL", name: "Health & Medical", description: null, sortOrder: 10,
  isActive: true, rowVersion: version,
}
const type: BenefitType = {
  id: "type", code: "HMO", name: "HMO", administrationMethod: 2, description: null, isActive: true, rowVersion: version,
}
const provider: BenefitProvider = {
  id: "provider", code: "SAMPLE-HMO", name: "Sample HMO Provider", kind: 1, contactPerson: "Contact",
  email: "contact@example.com", phone: "1234567", address: "Manila", notes: null, isActive: true, rowVersion: version,
}
const plan: BenefitPlan = {
  id: "plan", code: "HMO-STARTER", status: 2, publishedRevision: 1, rowVersion: version,
  definition: {
    name: "Starter HMO", description: "Starter", categoryId: "category", benefitTypeId: "type",
    providerId: "provider", effectiveFrom: "2026-01-01", effectiveTo: null, coverageAmount: 100000,
    coveragePercentage: null, employeeContribution: { type: 0, value: 0 },
    employerContribution: { type: 2, value: 5 }, allowsDependents: true, maxDependents: 2,
    requiresApproval: true, policyReference: "POL-1", notes: null,
  },
}
const options: BenefitPlanOptions = { categories: [category], types: [type], providers: [provider] }

const renderPage = (page: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{page}</MemoryRouter>
  </QueryClientProvider>)

it("displays the entitlement ledger and submits an adjustment with its reason", async () => {
  const entitlement: BenefitEntitlement = {
    id: "entitlement", employeeName: "System Administrator", planName: "Medical allowance",
    enrollmentId: "enrollment", code: "MEDICAL", name: "Medical expenses",
    unit: 1, periodType: 4, periodAmount: 1000, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31",
    prorateByDays: false, allowsCarryover: false, maxCarryoverAmount: 0, carryoverExpiryDays: null,
    isActive: true, totalAvailable: 800, totalReserved: 100, totalUtilized: 100,
    periods: [{ id: "period", status: 1, periodStartDate: "2026-01-01", periodEndDate: "2026-12-31",
      grantedAmount: 1000, carryoverAmount: 0, expiredAmount: 0, availableAmount: 800,
      reservedAmount: 100, utilizedAmount: 100 }],
  }
  vi.mocked(benefitsApi.entitlements).mockResolvedValue([entitlement])
  const entry = { id: "entry", entryType: 3, amount: 50, effectiveDate: "2026-05-01",
    sourceReference: null, reason: "Correction" }
  vi.spyOn(benefitsApi, "entitlementLedger").mockResolvedValue([entry])
  const adjustment = vi.spyOn(benefitsApi, "adjustEntitlement").mockResolvedValue(entry)
  renderPage(<EntitlementsSection company="company" enrollments={[]} manage />)

  fireEvent.click(await screen.findByRole("button", { name: "View ledger" }))
  const dialog = within(await screen.findByRole("dialog"))
  expect(await dialog.findByText("Correction")).toBeTruthy()
  fireEvent.change(dialog.getByLabelText("Adjustment amount"), { target: { value: "50" } })
  fireEvent.change(dialog.getByLabelText("Reason"), { target: { value: "Correction" } })
  fireEvent.click(dialog.getByRole("button", { name: "Record adjustment" }))
  expect(await dialog.findByText("Adjustment recorded.")).toBeTruthy()
  expect(adjustment).toHaveBeenCalledWith("company", entitlement.id, {
    amount: 50, reason: "Correction", idempotencyKey: expect.any(String),
  })
})

it("keeps claim approval and settlement distinct", async () => {
  const row: BenefitRequest = {
    id: "claim", employeeId: "employee", planId: "plan", planName: "Medical reimbursement",
    enrollmentId: null, dependentId: null, entitlementId: null, kind: 4, occurrenceDate: "2026-01-01",
    reason: "Expense reimbursement", remarks: null, receiptReference: "RCPT-1", documentId: null,
    documentVersionId: null, status: 5, utilizationStatus: 2, settlementStatus: 1, requestedAmount: 500,
    approvedAmount: 400, requiresApproval: true, approvalId: "approval", decisionReason: "Plan limit",
    settlementReference: null, createdAtUtc: "2026-01-01T00:00:00Z", submittedAtUtc: null,
    cancellationPending: false, rowVersion: version,
  }
  const requests = vi.spyOn(benefitsApi, "requests").mockResolvedValue([row])
  vi.spyOn(benefitsApi, "eligibilityEmployees").mockResolvedValue([])
  vi.spyOn(benefitsApi, "requestHistory").mockResolvedValue([])
  const change = vi.spyOn(benefitsApi, "changeRequest").mockImplementation(async () => {
    const settled = { ...row, settlementStatus: 2, settlementReference: "FIN-1" }
    requests.mockResolvedValue([settled])
    return settled
  })
  renderPage(<BenefitRequestsPage />)
  fireEvent.click(await screen.findByRole("button", { name: "Open request" }))
  const dialog = within(await screen.findByRole("dialog"))
  expect(dialog.getByText("Approved", { exact: true })).toBeTruthy()
  expect(dialog.getByText("Settlement Pending settlement")).toBeTruthy()
  fireEvent.click(dialog.getByRole("button", { name: "Confirm settlement" }))
  fireEvent.change(dialog.getByLabelText("Confirmed settlement reference"), { target: { value: "FIN-1" } })
  fireEvent.click(dialog.getByRole("button", { name: /^Confirm settle$/ }))
  expect(await dialog.findByText("Settlement Confirmed")).toBeTruthy()
  expect(change).toHaveBeenCalledWith("company", "claim", "settle", { reference: "FIN-1", rowVersion: version })
})

it("shows own benefits and sources requests from the self-service API", async () => {
  vi.spyOn(benefitsApi, "mine").mockResolvedValue({
    employeeId: "employee", employeeName: "Test employee", today: "2026-01-01",
    plans: [{ plan, eligibility: { eligible: true, reasons: [], eligibleDate: "2026-01-01",
      earliestCoverageDate: "2026-01-01", waitingPeriodDays: 0, exceptionApplied: null } }],
    enrollments: [], entitlements: [], memberships: [], dependents: [], requests: [],
  })
  vi.spyOn(benefitsApi, "myEvidence").mockResolvedValue([])
  const useAdminDirectory = vi.spyOn(benefitsApi, "eligibilityEmployees")
  renderPage(<MyBenefitsPage />)
  expect(await screen.findByText("Starter HMO")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "New request" }))
  const dialog = within(await screen.findByRole("dialog"))
  expect(dialog.getByRole("option", { name: "Starter HMO" })).toBeTruthy()
  expect(dialog.queryByLabelText("Employee", { exact: true })).toBeNull()
  expect(useAdminDirectory).not.toHaveBeenCalled()
})

it("links overview metrics to their filtered workspaces", async () => {
  vi.spyOn(benefitsApi, "overview").mockResolvedValue({
    asOf: "2026-01-01", from: "2025-10-03", to: "2026-01-01",
    activePlans: 1, activeEnrollments: 2, eligibleAwaitingEnrollment: 3,
    pendingRequests: 4, approvedUnsettled: 5, expiringCoverage: 6,
    departments: [], utilization: [], confirmedSettlements: [],
    configuredPremiums: [{ currency: "PHP", employeeCommitment: 200, employerCommitment: 400 }],
  })
  vi.spyOn(benefitsApi, "handoffs").mockResolvedValue([])
  renderPage(<BenefitsOverviewPage />)
  expect((await screen.findByRole("link", { name: "Approved and unsettled" })).getAttribute("href"))
    .toBe("/benefits/requests?status=unsettled")
  expect(screen.getByRole("heading", { name: "Configured premium commitments" })).toBeTruthy()
  expect(screen.getByText("PHP")).toBeTruthy()
})

it("loads plans, categories and types and publishes a draft plan", async () => {
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([plan])
  vi.spyOn(benefitsApi, "planOptions").mockResolvedValue(options)
  const revisions = vi.spyOn(benefitsApi, "revisions").mockResolvedValue([{
    number: 1, definition: { ...plan.definition, name: "Published HMO" }, categoryName: "Health & Medical",
    benefitTypeName: "HMO", administrationMethod: 2, providerName: "Sample HMO Provider",
    publishedAtUtc: "2026-01-01T00:00:00Z",
  }])
  const status = vi.spyOn(benefitsApi, "changePlanStatus").mockResolvedValue({ ...plan, status: 1 })

  renderPage(<PlansPage />)

  await screen.findByText("Starter HMO")
  expect(screen.getByText("HMO-STARTER", { exact: false })).toBeTruthy()
  expect(screen.getAllByText("Health & Medical").length).toBeGreaterThan(0)
  expect(screen.getByText("Provider administered")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "History" }))
  expect(await screen.findByText("Published HMO")).toBeTruthy()
  expect(revisions).toHaveBeenCalledWith("company", "plan", expect.any(AbortSignal))
  fireEvent.click(screen.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "Deactivate" }))
  await waitFor(() => expect(status).toHaveBeenCalledWith("company", plan, "deactivate"))
})

it("creates and edits providers with validated input", async () => {
  vi.spyOn(benefitsApi, "providers").mockResolvedValue([provider])
  const saveProvider = vi.spyOn(benefitsApi, "saveProvider").mockResolvedValue(provider)

  renderPage(<ProvidersPage />)

  await screen.findByText("Sample HMO Provider")
  expect(screen.getByText("HMO")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Edit" }))
  const name = await screen.findByLabelText("Provider name")
  fireEvent.change(name, { target: { value: "Updated Provider" } })
  fireEvent.click(screen.getByRole("button", { name: "Save provider" }))
  await waitFor(() => expect(saveProvider).toHaveBeenCalledWith("company", expect.objectContaining({
    name: "Updated Provider", code: "SAMPLE-HMO", kind: 1, email: "contact@example.com",
  }), provider))
})

it("creates benefit categories and types from the plans workspace", async () => {
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([plan])
  vi.spyOn(benefitsApi, "planOptions").mockResolvedValue(options)
  const saveCategory = vi.spyOn(benefitsApi, "saveCategory").mockResolvedValue(category)
  const saveType = vi.spyOn(benefitsApi, "saveType").mockResolvedValue(type)

  renderPage(<PlansPage />)

  await screen.findByText("Starter HMO")
  fireEvent.click(screen.getByRole("button", { name: "New category" }))
  fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Custom Category" } })
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "custom-cat" } })
  fireEvent.click(screen.getByRole("button", { name: "Save category" }))
  await waitFor(() => expect(saveCategory).toHaveBeenCalledWith("company", expect.objectContaining({
    code: "custom-cat", name: "Custom Category", isActive: true,
  }), undefined))

  await screen.findByText("Starter HMO")
  fireEvent.click(screen.getByRole("button", { name: "New type" }))
  fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Allowance" } })
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "ALLOWANCE" } })
  fireEvent.click(screen.getByRole("button", { name: "Save benefit type" }))
  await waitFor(() => expect(saveType).toHaveBeenCalledWith("company", expect.objectContaining({
    code: "ALLOWANCE", name: "Allowance", administrationMethod: 1, isActive: true,
  }), undefined))
})

const directory: BenefitDirectoryOptions = {
  departments: [{ id: "dept", name: "Administration", code: "ADMIN" }],
  positions: [{ id: "position", name: "Manager", code: "MANAGER" }],
  employmentTypes: [{ id: "perm", name: "Permanent", code: "PERMANENT" }],
  employmentStatuses: [{ id: "active", name: "Active", code: "ACTIVE" }],
}
const employment: BenefitEmployment = {
  employeeId: "employee-1", companyId: "company", employeeNumber: "ADMIN-001",
  fullName: "System Administrator", departmentId: "dept", departmentName: "Administration",
  positionId: "position", positionName: "Manager", employmentTypeId: "perm",
  employmentTypeCode: "PERMANENT", employmentTypeName: "Permanent", employmentStatusId: "active",
  employmentStatusName: "Active", statusAllowsAccess: true, originalHireDate: "2020-01-01",
  currentEmploymentStartDate: "2020-01-01", regularizationDate: null, isArchived: false, separationDate: null,
}

it("configures eligibility criteria and previews eligibility and exceptions", async () => {
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([plan])
  vi.spyOn(benefitsApi, "planOptions").mockResolvedValue(options)
  vi.spyOn(benefitsApi, "eligibilityOptions").mockResolvedValue(directory)
  vi.spyOn(benefitsApi, "eligibilityEmployees").mockResolvedValue([employment])
  const savePlan = vi.spyOn(benefitsApi, "savePlan").mockResolvedValue(plan)
  const preview: BenefitEligibilityPreview = {
    planId: "plan", planCode: "HMO-STARTER", planName: "Starter HMO", planStatus: 2, asOf: "2026-01-15",
    waitingPeriodDays: 15, items: [{
      employment,
      result: {
        eligible: true, reasons: [], eligibleDate: "2026-01-01", earliestCoverageDate: "2026-01-16",
        waitingPeriodDays: 15, exceptionApplied: null,
      },
    }],
  }
  const previewCall = vi.spyOn(benefitsApi, "preview").mockResolvedValue(preview)
  vi.spyOn(benefitsApi, "exceptions").mockResolvedValue([{
    id: "exception-1", planId: "plan", employeeId: "employee-1", employeeName: "System Administrator",
    employeeNumber: "ADMIN-001", exceptionType: 1, effectiveFrom: "2026-01-01", effectiveTo: null,
    reason: "Committee approval", isActive: true, createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null,
    rowVersion: version,
  }])
  const saveException = vi.spyOn(benefitsApi, "saveException").mockResolvedValue({
    id: "exception-2", planId: "plan", employeeId: "employee-1", employeeName: "System Administrator",
    employeeNumber: "ADMIN-001", exceptionType: 2, effectiveFrom: "2026-02-01", effectiveTo: null,
    reason: "Policy exclusion", isActive: true, createdAtUtc: "2026-02-01T00:00:00Z", updatedAtUtc: null,
    rowVersion: version,
  })

  renderPage(<PlansPage />)
  await screen.findByText("Starter HMO")

  fireEvent.click(within(screen.getByRole("list", { name: "Benefit plans" }))
    .getByRole("button", { name: "Edit" }))
  fireEvent.change(await screen.findByLabelText("Minimum tenure (days)"), { target: { value: "90" } })
  fireEvent.change(screen.getByLabelText("Waiting period (days)"), { target: { value: "15" } })
  fireEvent.click(screen.getByLabelText("Administration"))
  fireEvent.click(screen.getByLabelText("Require regularization"))
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }))
  await waitFor(() => expect(savePlan).toHaveBeenCalledWith("company", "HMO-STARTER", expect.objectContaining({
    eligibility: expect.objectContaining({
      departmentIds: ["dept"], employmentTypeIds: [], minimumTenureDays: 90, requiresRegularization: true,
      waitingPeriodDays: 15,
    }),
  }), plan))

  await screen.findByText("Starter HMO")
  fireEvent.click(screen.getByRole("button", { name: "Preview eligibility" }))
  expect(await screen.findByText("System Administrator")).toBeTruthy()
  expect(screen.getByText("Eligible")).toBeTruthy()
  expect(screen.getByText(/Earliest coverage/)).toBeTruthy()
  expect(previewCall).toHaveBeenCalledWith("company", "plan", expect.any(String), expect.any(AbortSignal))
  fireEvent.click(screen.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "Exceptions" }))
  expect(await screen.findByText("Committee approval")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "New exception" }))
  fireEvent.change(await screen.findByLabelText("Employee"), { target: { value: "employee-1" } })
  fireEvent.change(screen.getByLabelText("Exception type"), { target: { value: "2" } })
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Policy exclusion" } })
  fireEvent.click(screen.getByRole("button", { name: "Save exception" }))
  await waitFor(() => expect(saveException).toHaveBeenCalledWith("company", "plan", expect.objectContaining({
    employeeId: "employee-1", exceptionType: 2, reason: "Policy exclusion", isActive: true,
  }), undefined))
})

const membership: BenefitStatutoryMembership = {
  id: "membership-1", employeeId: "employee-1", employeeName: "System Administrator",
  employeeNumber: "ADMIN-001", program: 1, governmentIdentificationId: "gov-1",
  governmentIdNumber: "1234567890", governmentIdMasked: "••••••7890", governmentIdExpiry: null,
  verificationStatus: 2, registrationReference: "SSS-REG-001", registrationDate: "2025-02-01",
  employerCoverageContext: "Company coverage", documentReference: "DOC-1", notes: null,
  verifiedAtUtc: null, verifiedByUserId: null, rowVersion: version,
}

it("shows employee eligibility, masks government IDs and maintains statutory memberships", async () => {
  vi.spyOn(benefitsApi, "eligibilityEmployees").mockResolvedValue([employment])
  vi.spyOn(benefitsApi, "memberships").mockResolvedValue([membership])
  vi.spyOn(benefitsApi, "enrollments").mockResolvedValue([])
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([])
  const eligible = vi.spyOn(benefitsApi, "eligiblePlans").mockResolvedValue([{
    plan, eligibility: {
      eligible: true, reasons: [], eligibleDate: "2026-01-01", earliestCoverageDate: "2026-01-16",
      waitingPeriodDays: 0, exceptionApplied: null,
    },
  }])
  const createMembership = vi.spyOn(benefitsApi, "createMembership").mockResolvedValue(membership)
  const revealMembership = vi.spyOn(benefitsApi, "revealMembership")
    .mockResolvedValue({ number: "1234567890" })
  const updateMembership = vi.spyOn(benefitsApi, "updateMembership").mockResolvedValue({
    ...membership, verificationStatus: 3, verifiedAtUtc: "2026-03-01T00:00:00Z",
  })

  renderPage(<EmployeeBenefitsPage />)
  expect((await screen.findAllByText("System Administrator")).length).toBeGreaterThan(0)
  expect(await screen.findByText("SSS")).toBeTruthy()
  expect(screen.getByText("Pending")).toBeTruthy()
  expect(screen.getByText(membership.governmentIdMasked!)).toBeTruthy()
  expect(screen.queryByText("1234567890")).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "Reveal government ID for System Administrator" }))
  expect(await screen.findByText("1234567890")).toBeTruthy()
  expect(revealMembership).toHaveBeenCalledWith("company", "membership-1")
  fireEvent.click(screen.getByRole("button", { name: "Hide government ID for System Administrator" }))
  expect(screen.queryByText("1234567890")).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "Check eligibility" }))
  expect(await screen.findByText("Starter HMO")).toBeTruthy()
  expect(eligible).toHaveBeenCalledWith("company", "employee-1", expect.any(AbortSignal))
  fireEvent.click(screen.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "Edit membership" }))
  fireEvent.change(await screen.findByLabelText("Verification status"), { target: { value: "3" } })
  fireEvent.change(screen.getByLabelText("Registration reference"), { target: { value: "REG-UPDATED" } })
  fireEvent.click(screen.getByRole("button", { name: "Save membership" }))
  await waitFor(() => expect(updateMembership).toHaveBeenCalledWith("company", "membership-1",
    expect.objectContaining({ verificationStatus: 3, registrationReference: "REG-UPDATED", rowVersion: version })))

  await screen.findByText("Statutory memberships")
  fireEvent.click(screen.getByRole("button", { name: "New membership" }))
  fireEvent.change(await screen.findByLabelText("Employee"), { target: { value: "employee-1" } })
  fireEvent.change(screen.getByLabelText("Statutory program"), { target: { value: "2" } })
  fireEvent.click(screen.getByRole("button", { name: "Create membership" }))
  await waitFor(() => expect(createMembership).toHaveBeenCalledWith("company", "employee-1", 2))
})

const dependentOption: BenefitDependent = {
  id: "dep-1", fullName: "Jane Doe", relationship: "Spouse", dateOfBirth: "1990-01-01", sexCode: "F", isDependent: true,
}
const dependentOptionTwo: BenefitDependent = {
  id: "dep-2", fullName: "Junior Doe", relationship: "Child", dateOfBirth: "2015-05-01", sexCode: "M", isDependent: true,
}
const enrolledDependent: BenefitEnrollmentDependent = {
  id: "enrolled-dependent-1", organizationDependentId: "dep-1", fullName: "Jane Doe", relationship: "Spouse",
  dateOfBirth: "1990-01-01", sexCode: "F", additionalPremiumAmount: 250, verificationStatus: 1,
  documentReference: "DOC-1", notes: null, verifiedAtUtc: null, verifiedByUserId: null,
  coverageStartDate: "2026-06-01", coverageEndDate: "2026-12-31", coverageLimit: 5000, rowVersion: version,
}
const enrollment: BenefitEnrollment = {
  id: "enrollment-1", employeeId: "employee-1", employeeName: "System Administrator",
  employeeNumber: "ADMIN-001", planId: "plan", planCode: "HMO-STARTER", planName: "Starter HMO",
  planRevisionId: "revision-1", planRevisionNumber: 1, categoryName: "Health & Medical", benefitTypeName: "HMO",
  administrationMethod: 2, providerName: "Sample HMO Provider", status: 1, coverageStartDate: "2026-06-01",
  coverageEndDate: null, providerReference: "PROV-1", premiumArrangement: 2, employeePremiumAmount: 500,
  employerPremiumAmount: 1500, dependents: [enrolledDependent], dependentDetailsAvailable: true,
  createdAtUtc: "2026-06-01T00:00:00Z", updatedAtUtc: null, rowVersion: version,
}
const enrollmentHistory: BenefitEnrollmentHistory[] = [{
  id: "history-1", action: "Enrolled", fromStatus: null, toStatus: 1, reason: null,
  details: "Enrolled in Starter HMO revision 1 effective 2026-06-01.", actorUserId: "user-1",
  occurredAtUtc: "2026-06-01T00:00:00Z",
}, {
  id: "history-2", action: "DependentAdded", fromStatus: 1, toStatus: 1, reason: null,
  details: "Dependent Jane Doe added to coverage (coverage 2026-06-01 to 2026-12-31, limit 5000).",
  actorUserId: "user-1", occurredAtUtc: "2026-06-01T01:00:00Z",
}]

it("creates, bulk enrolls, updates and transitions benefit enrollments with dependent coverage", async () => {
  vi.spyOn(benefitsApi, "eligibilityEmployees").mockResolvedValue([employment])
  vi.spyOn(benefitsApi, "memberships").mockResolvedValue([])
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([plan])
  vi.spyOn(benefitsApi, "enrollments").mockResolvedValue([enrollment])
  vi.spyOn(benefitsApi, "enrollmentHistory").mockResolvedValue(enrollmentHistory)
  const enrollmentDependents = vi.spyOn(benefitsApi, "enrollmentDependents")
    .mockResolvedValue([dependentOption, dependentOptionTwo])
  const createEnrollment = vi.spyOn(benefitsApi, "createEnrollment").mockResolvedValue(enrollment)
  const bulkEnroll = vi.spyOn(benefitsApi, "bulkEnroll").mockResolvedValue({
    enrolled: [enrollment], failures: [{ employeeId: "employee-2", employeeName: "Second Employee", message: "Already enrolled" }],
  })
  const addDependent = vi.spyOn(benefitsApi, "addEnrollmentDependent").mockResolvedValue({
    ...enrolledDependent, id: "enrolled-dependent-2", organizationDependentId: "dep-2", fullName: "Junior Doe",
    relationship: "Child", additionalPremiumAmount: 150, documentReference: "DOC-2",
  })
  const updateDependent = vi.spyOn(benefitsApi, "updateEnrollmentDependent").mockResolvedValue({
    ...enrolledDependent, verificationStatus: 3, documentReference: "DOC-1", additionalPremiumAmount: 300,
    verifiedAtUtc: "2026-06-02T00:00:00Z", verifiedByUserId: "user-1",
  })
  const action = vi.spyOn(benefitsApi, "enrollmentAction").mockResolvedValue({
    ...enrollment, status: 2,
  })

  renderPage(<EmployeeBenefitsPage />)
  expect(await screen.findByRole("list", { name: "Benefit enrollments" })).toBeTruthy()
  expect(screen.getAllByText("Starter HMO").length).toBeGreaterThan(0)
  expect(screen.getByText("PROV-1")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Open enrollment" }))
  expect(await screen.findByText("Enrollment history")).toBeTruthy()
  expect(await screen.findByText("Enrolled in Starter HMO revision 1 effective 2026-06-01.")).toBeTruthy()
  expect(await screen.findByText("Dependent Jane Doe added to coverage (coverage 2026-06-01 to 2026-12-31, limit 5000).")).toBeTruthy()
  expect(screen.getByText("Jane Doe (Spouse)")).toBeTruthy()
  expect(screen.getByText(/Dependent coverage 2026-06-01 to 2026-12-31 · Limit 5000.00/)).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Edit dependent" }))
  fireEvent.change(screen.getByLabelText("Verification status"), { target: { value: "3" } })
  fireEvent.change(screen.getByLabelText("Document reference"), { target: { value: "DOC-1" } })
  fireEvent.change(screen.getByLabelText("Additional premium"), { target: { value: "300" } })
  fireEvent.change(screen.getByLabelText("Dependent coverage limit for Jane Doe"), { target: { value: "4000" } })
  fireEvent.click(screen.getByRole("button", { name: "Save dependent" }))
  await waitFor(() => expect(updateDependent).toHaveBeenCalledWith("company", "enrollment-1", "enrolled-dependent-1",
    expect.objectContaining({
      additionalPremiumAmount: 300, documentReference: "DOC-1", verificationStatus: 3, rowVersion: version,
      updateCoverage: true, coverageStartDate: "2026-06-01", coverageEndDate: "2026-12-31", coverageLimit: 4000,
    })))

  fireEvent.change(screen.getByLabelText("Organization dependent"), { target: { value: "dep-2" } })
  fireEvent.change(screen.getByLabelText("Dependent additional premium"), { target: { value: "150" } })
  fireEvent.change(screen.getByLabelText("Dependent document reference"), { target: { value: "DOC-2" } })
  fireEvent.change(screen.getByLabelText("New dependent coverage start"), { target: { value: "2026-07-01" } })
  fireEvent.change(screen.getByLabelText("New dependent coverage end"), { target: { value: "2026-11-30" } })
  fireEvent.change(screen.getByLabelText("New dependent coverage limit"), { target: { value: "2500" } })
  fireEvent.click(screen.getByRole("button", { name: "Add dependent" }))
  await waitFor(() => expect(addDependent).toHaveBeenCalledWith("company", "enrollment-1",
    expect.objectContaining({
      dependentId: "dep-2", additionalPremiumAmount: 150, documentReference: "DOC-2",
      coverageStartDate: "2026-07-01", coverageEndDate: "2026-11-30", coverageLimit: 2500,
    })))

  fireEvent.change(screen.getByLabelText("Action"), { target: { value: "activate" } })
  fireEvent.click(screen.getByRole("button", { name: "Apply status change" }))
  await waitFor(() => expect(action).toHaveBeenCalledWith("company", "enrollment-1", "activate", {
    rowVersion: version, reason: null, effectiveDate: null, operationId: expect.any(String),
  }))
  expect((await screen.findAllByText("Active")).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "New enrollment" }))
  fireEvent.change(await screen.findByLabelText("Employee"), { target: { value: "employee-1" } })
  await waitFor(() => expect(enrollmentDependents).toHaveBeenCalledWith("company", "employee-1", expect.any(AbortSignal)))
  expect(screen.getByLabelText("Published plan")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Coverage start"), { target: { value: "2026-06-01" } })
  fireEvent.click(await screen.findByLabelText("Jane Doe (Spouse)"))
  fireEvent.change(screen.getByLabelText("Additional premium for Jane Doe"), { target: { value: "200" } })
  fireEvent.change(screen.getByLabelText("Document reference for Jane Doe"), { target: { value: "DOC-NEW" } })
  fireEvent.change(screen.getByLabelText("Coverage start for Jane Doe"), { target: { value: "2026-06-15" } })
  fireEvent.change(screen.getByLabelText("Coverage end for Jane Doe"), { target: { value: "2026-12-31" } })
  fireEvent.change(screen.getByLabelText("Coverage limit for Jane Doe"), { target: { value: "3000" } })
  fireEvent.click(screen.getByRole("button", { name: "Create enrollment" }))
  await waitFor(() => expect(createEnrollment).toHaveBeenCalledWith("company", expect.objectContaining({
    employeeId: "employee-1", planId: "plan", premiumArrangement: 1, employeePremiumAmount: 0, employerPremiumAmount: 0,
    dependents: [{
      dependentId: "dep-1", additionalPremiumAmount: 200, documentReference: "DOC-NEW",
      coverageStartDate: "2026-06-15", coverageEndDate: "2026-12-31", coverageLimit: 3000,
    }],
  })))

  fireEvent.click(screen.getByRole("button", { name: "Bulk enrollment" }))
  fireEvent.click(await screen.findByLabelText("System Administrator (ADMIN-001)"))
  fireEvent.click(screen.getByRole("button", { name: "Enroll selected employees" }))
  await waitFor(() => expect(bulkEnroll).toHaveBeenCalledWith("company", expect.objectContaining({
    planId: "plan", employeeIds: ["employee-1"], premiumArrangement: 1,
  })))
  expect(await screen.findByText("Enrolled: 1 employee(s). Failures: 1.")).toBeTruthy()
  expect(screen.getByText("Second Employee: Already enrolled")).toBeTruthy()
})

it("filters ineligible dependent relationships and validates dependent coverage before submission", async () => {
  const restrictedPlan: BenefitPlan = {
    ...plan,
    definition: { ...plan.definition, allowedDependentRelationships: ["Child"], maxDependents: 1 },
  }
  vi.spyOn(benefitsApi, "eligibilityEmployees").mockResolvedValue([employment])
  vi.spyOn(benefitsApi, "memberships").mockResolvedValue([])
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([restrictedPlan])
  vi.spyOn(benefitsApi, "enrollments").mockResolvedValue([])
  const loadDependents = vi.spyOn(benefitsApi, "enrollmentDependents")
    .mockResolvedValue([dependentOption, dependentOptionTwo])
  const createEnrollment = vi.spyOn(benefitsApi, "createEnrollment").mockResolvedValue(enrollment)

  renderPage(<EmployeeBenefitsPage />)
  fireEvent.click(await screen.findByRole("button", { name: "New enrollment" }))
  fireEvent.change(await screen.findByLabelText("Employee"), { target: { value: "employee-1" } })
  await waitFor(() => expect(loadDependents).toHaveBeenCalledWith("company", "employee-1", expect.any(AbortSignal)))
  expect(await screen.findByText("Junior Doe (Child)")).toBeTruthy()
  expect(screen.queryByText("Jane Doe (Spouse)")).toBeNull()
  fireEvent.click(screen.getByLabelText("Junior Doe (Child)"))
  fireEvent.change(screen.getByLabelText("Coverage start"), { target: { value: "2026-06-01" } })
  fireEvent.change(screen.getByLabelText("Coverage end"), { target: { value: "2026-06-30" } })
  fireEvent.change(screen.getByLabelText("Coverage limit for Junior Doe"), { target: { value: "150000" } })
  fireEvent.click(screen.getByRole("button", { name: "Create enrollment" }))
  expect(await screen.findByText("The dependent coverage limit cannot exceed the plan coverage limit of 100000.00.")).toBeTruthy()
  expect(createEnrollment).not.toHaveBeenCalled()

  fireEvent.change(screen.getByLabelText("Coverage limit for Junior Doe"), { target: { value: "5000" } })
  fireEvent.change(screen.getByLabelText("Coverage start for Junior Doe"), { target: { value: "2026-07-01" } })
  fireEvent.click(screen.getByRole("button", { name: "Create enrollment" }))
  expect(await screen.findByText("Dependent coverage start cannot be after the enrollment coverage end.")).toBeTruthy()
  expect(createEnrollment).not.toHaveBeenCalled()
})

it("hides dependent details and dependent management without sensitive access", async () => {
  permissionState.denied.add("benefits.sensitive.read")
  const redactedEnrollment = { ...enrollment, dependents: [], dependentDetailsAvailable: false }
  vi.spyOn(benefitsApi, "eligibilityEmployees").mockResolvedValue([employment])
  vi.spyOn(benefitsApi, "memberships").mockResolvedValue([])
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([plan])
  vi.spyOn(benefitsApi, "enrollments").mockResolvedValue([redactedEnrollment])
  vi.spyOn(benefitsApi, "enrollmentHistory").mockResolvedValue(enrollmentHistory)
  const loadDependents = vi.spyOn(benefitsApi, "enrollmentDependents")

  renderPage(<EmployeeBenefitsPage />)
  fireEvent.click(await screen.findByRole("button", { name: "Open enrollment" }))
  expect(await screen.findByText("Dependent coverage details require sensitive Benefits access.")).toBeTruthy()
  expect(screen.queryByText("Jane Doe (Spouse)")).toBeNull()
  expect(screen.queryByRole("button", { name: "Edit dependent" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Add dependent" })).toBeNull()
  expect(loadDependents).not.toHaveBeenCalled()
  expect(screen.getByRole("button", { name: "Apply status change" })).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "New enrollment" }))
  fireEvent.change(await screen.findByLabelText("Employee"), { target: { value: "employee-1" } })
  expect(screen.getByText("Dependent coverage requires sensitive Benefits access.")).toBeTruthy()
  expect(loadDependents).not.toHaveBeenCalled()
})
