import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch } from "@/test/company-fetch"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import { companyContext } from "@/services/company-context"
import type { Employee, EmployeeCompleteness } from "@/features/organization/employees/schemas/employee-schema"
import type { EmployeeProfile } from "@/features/organization/employees/schemas/employee-profile-schema"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const EMP_ID = "00000000-0000-0000-0000-000000000010"
const DEPT_IT = "10000000-0000-0000-0000-000000000010"
const POS_DEV = "20000000-0000-0000-0000-000000000010"
const TYPE_PERM = "30000000-0000-0000-0000-000000000010"
const STATUS_ACTIVE = "40000000-0000-0000-0000-000000000010"

function makeEmployee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: EMP_ID,
    employeeNumber: "EMP-2026-0001",
    firstName: "Juan",
    middleName: null,
    lastName: "Dela Cruz",
    nameSuffix: null,
    preferredName: null,
    dateOfBirth: "1995-01-15",
    sexCode: "M",
    civilStatusCode: "S",
    nationalityCode: "PHL",
    workEmail: "juan@example.com",
    workPhone: null,
    workPhoneExtension: null,
    profilePhoto: null,
    departmentId: DEPT_IT,
    departmentName: "IT Department",
    positionId: POS_DEV,
    positionName: "Software Developer",
    reportsToEmployeeId: null,
    supervisorName: null,
    workLocationId: null,
    workLocationName: null,
    employmentTypeId: TYPE_PERM,
    employmentTypeName: "Permanent",
    employmentStatusId: STATUS_ACTIVE,
    employmentStatusName: "Active",
    originalHireDate: "2026-01-15",
    currentEmploymentStartDate: "2026-01-15",
    regularizationDate: null,
    separationDate: null,
    separationReasonId: null,
    separationReasonName: null,
    isArchived: false,
    archivedAtUtc: null,
    archivedByUserId: null,
    createdAtUtc: "2026-01-15T00:00:00Z",
    updatedAtUtc: null,
    createdByUserId: null,
    updatedByUserId: null,
    rowVersion: "AQ==",
    ...overrides,
  }
}

function makeCompleteness(overrides: Partial<EmployeeCompleteness> = {}): EmployeeCompleteness {
  return {
    employeeId: EMP_ID,
    percentage: 75,
    privateAccess: true,
    historyAccess: true,
    documentsAccess: true,
    sections: [
      { key: "personal", label: "Personal information", isComplete: true, completedCount: 5, requiredCount: 5, missingItems: [] },
      { key: "employment", label: "Employment information", isComplete: true, completedCount: 2, requiredCount: 2, missingItems: [] },
      { key: "documents", label: "Supporting documents", isComplete: false, completedCount: 0, requiredCount: 1, missingItems: ["NBI Clearance"] },
    ],
    ...overrides,
    documentRequirements: overrides.documentRequirements ?? [],
  }
}

function makeProfile(): EmployeeProfile {
  return {
    employeeId: EMP_ID,
    isArchived: false,
    identifiersMasked: false,
    personalInformation: {
      birthDate: "1995-01-15",
      birthPlace: "Manila",
      sexCode: "M",
      civilStatusCode: "S",
      citizenship: "Filipino",
      bloodType: "O+",
      createdAtUtc: "2026-01-15T00:00:00Z",
      rowVersion: "AQ==",
    },
    contactInformation: {
      personalEmail: "juan.personal@example.com",
      mobileNumber: "+639171234567",
      telephoneNumber: null,
      createdAtUtc: "2026-01-15T00:00:00Z",
      rowVersion: "Ag==",
    },
    addresses: [],
    emergencyContacts: [],
    familyMembers: [
      {
        id: "fam-1",
        employeeId: EMP_ID,
        fullName: "Maria Dela Cruz",
        relationship: "Spouse",
        dateOfBirth: "1996-03-10",
        sexCode: "F",
        occupation: "Teacher",
        employer: "DepEd",
        contactNumber: "+639170000000",
        isDependent: true,
        createdAtUtc: "2026-01-15T00:00:00Z",
        rowVersion: "Aw==",
      },
    ],
    governmentIdentifications: [],
    education: [],
    workExperiences: [],
    eligibilities: [],
    licenses: [],
    trainings: [],
    skills: [],
    references: [],
  }
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

function makeAccount(permissions: string[], employeeId: string | null = null) {
  return {
    id: "user-1",
    username: "hr.admin",
    email: "hr@example.com",
    roles: ["HR"],
    permissions,
    mustChangePassword: false,
    employeeId,
    departmentId: null,
    authenticatorEnabled: false,
  }
}

function signInWithPermissions() {
  store.dispatch(signedIn(session()))
}

afterEach(() => {
  vi.unstubAllGlobals()
  store.dispatch(signedOut(""))
})

it("renders dedicated employee profile header, completeness overview, and lazy-loads tabs", async () => {
  const calls: string[] = []
  const employee = makeEmployee()
  const completeness = makeCompleteness({
    documentRequirements: ["Missing", "PendingVerification", "Expiring", "Expired"].map((status, index) => ({
      documentTypeId: `document-type-${index}`,
      documentTypeName: `Document ${index + 1}`,
      status,
      allowsExemption: false,
      dueDate: null,
      graceEndsOn: null,
      expirationDate: null,
      exemptionId: null,
      exemptionRowVersion: null,
    })),
  })
  const profile = makeProfile()
  const perms = [
    "employees.read",
    "employees.private",
    "employees.manage",
    "employees.history.read",
    "employees.documents.read",
    "employees.documents.manage",
  ]

  vi.stubGlobal("fetch", withCompanyFetch(vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.endsWith("/api/users/me")) return jsonResponse(makeAccount(perms))
    if (url.endsWith("/api/navigation/tree")) return jsonResponse([])
    if (url.endsWith(`/api/organization/employees/${EMP_ID}`)) return jsonResponse(employee)
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/completeness`)) return jsonResponse(completeness)
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/assignments`)) return jsonResponse([])
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/employment-history`)) return jsonResponse([])
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/profile`)) return jsonResponse(profile)
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/documents`)) return jsonResponse([])
    if (url.endsWith("/api/organization/document-types")) return jsonResponse([])
    return jsonResponse({}, 404)
  })))

  signInWithPermissions()
  render(
    <MemoryRouter initialEntries={[`/organization/employees/${EMP_ID}`]}>
      <AppProviders><AppRouter/></AppProviders>
    </MemoryRouter>,
  )

  expect(await screen.findByRole("heading", { name: "Juan Dela Cruz" }, { timeout: 3000 })).toBeTruthy()
  expect(screen.getByText("EMP-2026-0001")).toBeTruthy()
  expect(screen.getByText("Software Developer · IT Department")).toBeTruthy()
  expect(screen.getByText("Active")).toBeTruthy()

  // Overview tab shows employment type, date hired, completeness bar, and breakdown.
  expect(await screen.findByText("Permanent")).toBeTruthy()
  expect(screen.getByText("January 15, 2026")).toBeTruthy()
  expect(screen.getByText("75%")).toBeTruthy()
  expect(screen.getByRole("progressbar", { name: "201 Records completeness" }).getAttribute("aria-valuenow")).toBe("75")
  expect(screen.getByText("Missing: NBI Clearance")).toBeTruthy()
  const documentSummary = screen.getByRole("region", { name: "Document compliance summary" })
  expect(within(documentSummary).getByText("Needs action")).toBeTruthy()
  expect(within(documentSummary).getByText("Pending verification")).toBeTruthy()
  expect(within(documentSummary).getByText("Expiring")).toBeTruthy()
  expect(within(documentSummary).getByText("Expired")).toBeTruthy()
  expect(within(documentSummary).getByRole("button", { name: "Review requirements" })).toBeTruthy()

  // Lazy-loading check: Overview must NOT fetch profile, assignments, history, or documents.
  expect(calls.some(u => u.includes("/profile"))).toBe(false)
  expect(calls.some(u => u.includes("/assignments"))).toBe(false)
  expect(calls.some(u => u.includes("/employment-history"))).toBe(false)
  expect(calls.some(u => u.includes("/documents"))).toBe(false)

  // Switch to Employment tab -> lazy-loads assignments and employment-history.
  fireEvent.click(screen.getByRole("tab", { name: "Employment" }))
  await waitFor(() => {
    expect(calls.some(u => u.includes("/assignments"))).toBe(true)
    expect(calls.some(u => u.includes("/employment-history"))).toBe(true)
  })

  expect(calls.some(u => u.includes("/profile"))).toBe(false)

  // Switch to Personal tab -> lazy-loads profile.
  fireEvent.click(screen.getByRole("tab", { name: "Personal" }))
  expect(await screen.findByText("juan.personal@example.com")).toBeTruthy()
  expect(calls.some(u => u.includes("/profile"))).toBe(true)

  // Switch to Family tab -> displays family member without duplicate profile fetch.
  fireEvent.click(screen.getByRole("tab", { name: "Family" }))
  expect(await screen.findByText("Maria Dela Cruz")).toBeTruthy()

  // Switch to Documents tab -> lazy-loads documents.
  fireEvent.click(screen.getByRole("tab", { name: "Documents" }))
  await waitFor(() => {
    expect(calls.some(u => u.endsWith("/documents"))).toBe(true)
  })
  fireEvent.click(screen.getByRole("tab", { name: "Requirements" }))
  expect(await screen.findByText("NBI Clearance")).toBeTruthy()
})

it("renders self-service documents through the existing Employee Files UI and self-scoped APIs", async () => {
  const calls: string[] = []
  const permissions = ["employees.documents.self.read", "employees.documents.self.manage"]
  const completeness: EmployeeCompleteness = {
    employeeId: EMP_ID,
    percentage: 50,
    privateAccess: false,
    historyAccess: false,
    documentsAccess: true,
    sections: [
      { key: "employment", label: "Employment information", isComplete: true, completedCount: 2, requiredCount: 2, missingItems: [] },
      { key: "documents", label: "Supporting documents", isComplete: false, completedCount: 0, requiredCount: 1, missingItems: ["PDS (PendingVerification)"] },
    ],
    documentRequirements: [{
      documentTypeId: "50000000-0000-0000-0000-000000000010",
      documentTypeName: "Personal Data Sheet",
      status: "PendingVerification",
      allowsExemption: false,
      dueDate: null,
      graceEndsOn: null,
      expirationDate: null,
      exemptionId: null,
      exemptionRowVersion: null,
    }],
  }

  vi.stubGlobal("fetch", withCompanyFetch(vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.endsWith("/api/users/me")) return jsonResponse(makeAccount(permissions, EMP_ID))
    if (url.endsWith("/api/navigation/tree")) return jsonResponse([])
    if (url.endsWith("/api/organization/me/completeness")) return jsonResponse(completeness)
    if (url.endsWith("/api/organization/me/documents")) return jsonResponse([])
    if (url.endsWith("/api/organization/me/document-types")) return jsonResponse([{
      id: "50000000-0000-0000-0000-000000000010",
      code: "PDS",
      name: "Personal Data Sheet",
      allowsEmployeeSelfService: true,
      createdAtUtc: "2026-01-15T00:00:00Z",
    }])
    return jsonResponse({}, 404)
  })))

  signInWithPermissions()
  render(
    <MemoryRouter initialEntries={["/organization/me"]}>
      <AppProviders><AppRouter/></AppProviders>
    </MemoryRouter>,
  )

  expect(await screen.findByRole("heading", { name: "My employee documents" }, { timeout: 3000 })).toBeTruthy()
  expect(screen.getByRole("heading", { name: "My documents" })).toBeTruthy()
  expect(await screen.findByText("Pending Verification")).toBeTruthy()
  expect(screen.getByRole("button", { name: "Upload document" })).toBeTruthy()
  const requestPaths = calls.map(call => new URL(call, "http://localhost").pathname)
  expect(requestPaths).toContain("/api/organization/me/documents")
  expect(requestPaths).toContain("/api/organization/me/document-types")
  expect(requestPaths).not.toContain(`/api/organization/employees/${EMP_ID}/documents`)
})

it("lets authorized Employee 201 users record reasoned requirement exemptions", async () => {
  const typeId = "60000000-0000-0000-0000-000000000010"
  const perms = [
    "employees.read",
    "employees.documents.read",
    "employees.documents.requirements.manage",
  ]
  const completeness = makeCompleteness({
    documentRequirements: [{
      documentTypeId: typeId,
      documentTypeName: "NBI Clearance",
      status: "Overdue",
      allowsExemption: true,
      dueDate: "2026-01-15",
      graceEndsOn: "2026-01-20",
      expirationDate: null,
      exemptionId: null,
      exemptionRowVersion: null,
    }],
  })
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith("/api/users/me")) return jsonResponse(makeAccount(perms))
    if (url.endsWith("/api/navigation/tree")) return jsonResponse([])
    if (url.endsWith(`/api/organization/employees/${EMP_ID}`)) return jsonResponse(makeEmployee())
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/completeness`)) return jsonResponse(completeness)
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/documents/requirements/${typeId}/exemption`)
      && init?.method === "PUT") {
      return jsonResponse({
        id: "70000000-0000-0000-0000-000000000010",
        employeeId: EMP_ID,
        documentTypeId: typeId,
        reason: "Awaiting government appointment",
        expiresOn: null,
        status: "Active",
        createdAtUtc: "2026-01-15T00:00:00Z",
        rowVersion: "AQ==",
      })
    }
    return jsonResponse({}, 404)
  })
  vi.stubGlobal("fetch", withCompanyFetch(fetchMock))
  signInWithPermissions()
  render(
    <MemoryRouter initialEntries={[`/organization/employees/${EMP_ID}`]}>
      <AppProviders><AppRouter/></AppProviders>
    </MemoryRouter>,
  )

  fireEvent.click(await screen.findByRole("tab", { name: "Requirements" }))
  fireEvent.click(await screen.findByRole("button", { name: "Exempt requirement" }))
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Awaiting government appointment" } })
  fireEvent.click(screen.getByRole("button", { name: "Save exemption" }))

  expect(await screen.findByText("Requirement exemption recorded.")).toBeTruthy()
  const call = fetchMock.mock.calls.find(([input, init]) =>
    String(input).endsWith(`/documents/requirements/${typeId}/exemption`) && init?.method === "PUT")
  expect(call).toBeTruthy()
  expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({
    reason: "Awaiting government appointment",
    expiresOn: null,
  })
})

it("shows source-owned contracts, movements and authorized relations in the same Employee 201 workspace", async () => {
  const companyId = "50000000-0000-0000-0000-000000000010"
  const calls: string[] = []
  companyContext.select(companyId, true)
  const perms = [
    "employees.read",
    "personnel.contracts.read",
    "personnel.movements.read",
    "employee-relations.history.read",
  ]
  vi.stubGlobal("fetch", withCompanyFetch(vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.endsWith("/api/users/me")) return jsonResponse(makeAccount(perms))
    if (url.endsWith("/api/navigation/tree")) return jsonResponse([])
    if (url.endsWith(`/api/organization/employees/${EMP_ID}`)) return jsonResponse(makeEmployee())
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/completeness`))
      return jsonResponse(makeCompleteness())
    if (url.endsWith("/api/personnel/contracts/contract-1/attachments")) return jsonResponse([{
      id: "contract-file-1", fileName: "signed-contract.pdf", contentType: "application/pdf",
      fileSize: 4096, uploadedAtUtc: "2024-01-02T00:00:00Z",
    }])
    if (url.includes("/api/personnel/contracts?employeeId=")) return jsonResponse([{
      id: "contract-1", contractNumber: "CON-001", contractTypeName: "Regular",
      startDate: "2024-01-01", endDate: null, jobTitle: "HR Officer", status: "Active",
    }])
    if (url.endsWith("/api/personnel/movements/movement-1/attachments")) return jsonResponse([{
      id: "movement-file-1", fileName: "promotion-approval.pdf", contentType: "application/pdf",
      fileSize: 2048, uploadedAtUtc: "2025-01-01T00:00:00Z",
    }])
    if (url.includes("/api/personnel/movements?employeeId=")) return jsonResponse([{
      id: "movement-1", movementNumber: "MOV-001", movementTypeName: "Promotion",
      effectiveDate: "2025-01-01", companyName: "Example Company", targetCompanyName: "Example Company",
      isCrossCompany: false, status: "Executed", reason: "Promotion",
    }])
    if (url.includes("/api/employee-relations/history?employeeId=")) return jsonResponse([{
      id: "history-1", caseId: "case-1", caseNumber: "ER-001", respondentEmployeeId: EMP_ID,
      eventType: "Case closed", details: "Authorized release", occurredAtUtc: "2025-01-02T00:00:00Z",
    }])
    return jsonResponse({}, 404)
  })))
  signInWithPermissions()
  render(
    <MemoryRouter initialEntries={[`/organization/employees/${EMP_ID}`]}>
      <AppProviders><AppRouter/></AppProviders>
    </MemoryRouter>,
  )

  expect(await screen.findByRole("heading", { name: "Juan Dela Cruz" }, { timeout: 3000 })).toBeTruthy()
  fireEvent.click(screen.getByRole("tab", { name: "Contracts" }))
  expect(await screen.findByText(/CON-001/)).toBeTruthy()
  expect(await screen.findByText("signed-contract.pdf")).toBeTruthy()
  fireEvent.click(screen.getByRole("tab", { name: "Movements" }))
  expect(await screen.findByText(/MOV-001/)).toBeTruthy()
  expect(await screen.findByText("promotion-approval.pdf")).toBeTruthy()
  fireEvent.click(screen.getByRole("tab", { name: "Relations" }))
  expect(await screen.findByText(/ER-001/)).toBeTruthy()
  expect(calls.some(url => url.includes("employeeId=" + EMP_ID))).toBe(true)
  companyContext.select(null, true)
})

it("hides private 201 tabs and blocks private requests when employees.private is missing", async () => {
  const calls: string[] = []
  const employee = makeEmployee({ dateOfBirth: null, sexCode: null, civilStatusCode: null, nationalityCode: null })
  const completeness = makeCompleteness({
    percentage: 100,
    privateAccess: false,
    sections: [
      { key: "employment", label: "Employment information", isComplete: true, completedCount: 2, requiredCount: 2, missingItems: [] },
    ],
  })

  const perms = ["employees.read"]
  vi.stubGlobal("fetch", withCompanyFetch(vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.endsWith("/api/users/me")) return jsonResponse(makeAccount(perms))
    if (url.endsWith("/api/navigation/tree")) return jsonResponse([])
    if (url.endsWith(`/api/organization/employees/${EMP_ID}`)) return jsonResponse(employee)
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/completeness`)) return jsonResponse(completeness)
    return jsonResponse({}, 404)
  })))

  signInWithPermissions()
  render(
    <MemoryRouter initialEntries={[`/organization/employees/${EMP_ID}?tab=personal`]}>
      <AppProviders><AppRouter/></AppProviders>
    </MemoryRouter>,
  )

  expect(await screen.findByRole("heading", { name: "Juan Dela Cruz" }, { timeout: 3000 })).toBeTruthy()
  const tablist = screen.getByRole("tablist", { name: "Employee 201 sections" })
  expect(within(tablist).getByRole("tab", { name: "Overview" })).toBeTruthy()
  expect(within(tablist).getByRole("tab", { name: "Employment" })).toBeTruthy()
  expect(within(tablist).queryByRole("tab", { name: "Personal" })).toBeNull()
  expect(within(tablist).queryByRole("tab", { name: "Family" })).toBeNull()
  expect(within(tablist).queryByRole("tab", { name: "Qualifications" })).toBeNull()
  expect(within(tablist).queryByRole("tab", { name: "Documents" })).toBeNull()
  expect(within(tablist).queryByRole("tab", { name: "Overtime" })).toBeNull()

  // Falls back to Overview and never fires forbidden /profile or /documents requests.
  expect(await screen.findByText(/require employees\.private/i)).toBeTruthy()
  expect(calls.some(u => u.includes("/profile"))).toBe(false)
  expect(calls.some(u => u.includes("/documents"))).toBe(false)
})

it("shows authorized Overtime history in Employee 201 without exposing other source tabs", async () => {
  const companyId = "50000000-0000-0000-0000-000000000010"
  const calls: string[] = []
  companyContext.select(companyId, true)
  const perms = ["employees.read", "employees.documents.read", "overtime.history.read",
    "overtime.requests.read", "overtime.verification.read"]
  vi.stubGlobal("fetch", withCompanyFetch(vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.endsWith("/api/users/me")) return jsonResponse(makeAccount(perms))
    if (url.endsWith("/api/navigation/tree")) return jsonResponse([])
    if (url.endsWith(`/api/organization/employees/${EMP_ID}`)) return jsonResponse(makeEmployee())
    if (url.endsWith(`/api/organization/employees/${EMP_ID}/completeness`)) return jsonResponse(makeCompleteness())
    if (url.endsWith(`/api/overtime/employees/${EMP_ID}/history`)) return jsonResponse({
      open: { pendingSubmission: 1, underApproval: 2, awaitingVerification: 3, needsVerificationReview: 4,
        pendingPayroll: 5, ctoCredits: 6, ctoReconciliation: 7, policyExceptions: 8, outstandingCompensation: 9 },
      requests: [{ id: "req-1", employeeId: EMP_ID, employeeName: "Juan Dela Cruz", employeeNumber: "EMP-2026-0001",
        workDate: "2027-02-01", state: 1, requestedMinutes: 90 }],
      actualWork: [{ verificationId: "ver-1", requestId: "req-1", workDate: "2027-02-01", approvedMinutes: 90,
        actualMinutes: 100, verifiedMinutes: 80, outcome: 0,
        compensation: [{ kind: 0, status: 0, leaveDays: null, expiresOn: null }] }],
    })
    return jsonResponse({}, 404)
  })))
  signInWithPermissions()
  render(
    <MemoryRouter initialEntries={[`/organization/employees/${EMP_ID}?tab=overtime`]}>
      <AppProviders><AppRouter/></AppProviders>
    </MemoryRouter>,
  )

  expect(await screen.findByRole("heading", { name: "Juan Dela Cruz" }, { timeout: 3000 })).toBeTruthy()
  const tablist = screen.getByRole("tablist", { name: "Employee 201 sections" })
  expect(within(tablist).getByRole("tab", { name: "Overtime" })).toBeTruthy()
  const history = await screen.findByRole("region", { name: "Employee overtime history" })
  expect(within(history).getByText(/100 actual minutes/)).toBeTruthy()
  expect(within(history).getByRole("link", { name: "Open Employee Files" }).getAttribute("href"))
    .toBe(`/organization/employees/${EMP_ID}?tab=documents`)
  expect(calls.some(url => url.endsWith(`/api/overtime/employees/${EMP_ID}/history`))).toBe(true)
  companyContext.select(null, true)
})
