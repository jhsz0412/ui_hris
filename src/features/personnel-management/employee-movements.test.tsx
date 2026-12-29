import { pickSearchOption } from "@/test/searchable-select"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, expect, it, vi } from "vitest"
import { signedIn, signedOut, store } from "@/app/store/store"
import { companyContext } from "@/services/company-context"
import { testCompany, withCompanyFetch } from "@/test/company-fetch"
import EmployeeMovementsPage from "./EmployeeMovementsPage"
import type { EmployeeMovement, MovementOptions } from "./movements-api"

const employeeId = "22222222-2222-2222-2222-222222222222"
const movementTypeId = "33333333-3333-3333-3333-333333333333"
const movementId = "44444444-4444-4444-4444-444444444444"

const options: MovementOptions = {
  employees: [{
    id: employeeId,
    personId: "11111111-1111-1111-1111-111111111111",
    employeeNumber: "E001",
    name: "Alex Santos",
    isArchived: false,
    companyId: testCompany.id,
    companyName: testCompany.displayName,
    departmentId: "dept-1",
    departmentName: "HR",
    positionId: "pos-1",
    positionName: "Specialist",
    employmentTypeId: "type-1",
    employmentTypeName: "Permanent",
    employmentStatusId: "status-1",
    employmentStatusName: "Active",
    reportsToEmployeeId: null,
    reportsToEmployeeName: null,
    workLocationId: null,
    workLocationName: null,
    currentEmploymentStartDate: "2024-01-01",
    regularizationDate: null,
  }],
  movementTypes: [{ id: movementTypeId, code: "PROMOTION", name: "Promotion" }],
  targetCompanies: [{ id: testCompany.id, code: testCompany.code, name: testCompany.displayName }],
  targetCompanyId: testCompany.id,
  departments: [{ id: "dept-1", name: "HR" }],
  positions: [{ id: "pos-1", name: "Specialist" }, { id: "pos-2", name: "Manager" }],
  employmentTypes: [{ id: "type-1", name: "Permanent" }],
  employmentStatuses: [{ id: "status-1", name: "Active" }],
  workLocations: [{ id: "loc-1", name: "HQ" }],
  supervisors: [],
}

const sampleMovement: EmployeeMovement = {
  id: movementId,
  movementNumber: "MV-001",
  companyId: testCompany.id,
  companyName: testCompany.displayName,
  targetCompanyId: testCompany.id,
  targetCompanyName: testCompany.displayName,
  isCrossCompany: false,
  employeeId,
  personId: "11111111-1111-1111-1111-111111111111",
  employeeName: "Alex Santos",
  employeeNumber: "E001",
  movementTypeId,
  movementTypeCode: "PROMOTION",
  movementTypeName: "Promotion",
  effectiveDate: "2027-02-01",
  endDate: null,
  reason: "Merit",
  remarks: null,
  status: "Draft",
  version: 1,
  approvalRequestId: null,
  executedDate: null,
  executedAtUtc: null,
  destinationEmployeeId: null,
  destinationSetupRequired: false,
  destinationSetupNotes: null,
  failureReason: null,
  createdAtUtc: "2027-01-01T00:00:00Z",
  updatedAtUtc: null,
  rowVersion: "AQID",
  changes: [{
    id: "chg-1",
    attributeCode: "Position",
    previousValueId: "pos-1",
    previousValueText: null,
    previousDisplay: "Specialist",
    newValueId: "pos-2",
    newValueText: null,
    newDisplay: "Manager",
  }],
}

afterEach(() => {
  vi.unstubAllGlobals()
  companyContext.select(null)
  store.dispatch(signedOut(""))
})

it("creates and cancels a draft employee movement with company scope and rowVersion", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)

  const calls: Array<{ path: string; method: string; body: string | null }> = []
  let items: EmployeeMovement[] = []

  vi.stubGlobal("fetch", withCompanyFetch(async (input, init) => {
    const url = new URL(input)
    const method = init?.method ?? "GET"
    if (url.pathname === "/api/users/me") {
      return Response.json({ username: "admin", roles: [], permissions: ["personnel.movements.read", "personnel.movements.manage"] })
    }
    if (url.pathname.startsWith("/api/personnel/movements")) {
      calls.push({ path: url.pathname + url.search, method, body: typeof init?.body === "string" ? init.body : null })
    }
    if (url.pathname === "/api/personnel/movements/options") return Response.json(options)
    if (url.pathname === "/api/personnel/movements" && method === "GET") return Response.json(items)
    if (url.pathname === "/api/personnel/movements" && method === "POST") {
      items = [sampleMovement]
      return Response.json(sampleMovement, { status: 201 })
    }
    if (url.pathname === `/api/personnel/movements/${movementId}`) return Response.json(items[0])
    if (url.pathname === `/api/personnel/movements/${movementId}/attachments`) return Response.json([])
    if (url.pathname === `/api/personnel/movements/${movementId}/approval`) return Response.json(null)
    if (url.pathname === `/api/personnel/movements/${movementId}/submit`) {
      items = [{ ...sampleMovement, status: "PendingApproval" }]
      return Response.json(items[0])
    }
    if (url.pathname === `/api/personnel/movements/${movementId}/cancel`) {
      items = [{ ...sampleMovement, status: "Cancelled" }]
      return new Response(null, { status: 204 })
    }
    return new Response(null, { status: 404 })
  }))

  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <EmployeeMovementsPage />
      </QueryClientProvider>
    </MemoryRouter>,
  )

  fireEvent.click(await screen.findByRole("button", { name: /New movement/i }))
  fireEvent.change(screen.getByLabelText(/Movement number/i), { target: { value: "MV-001" } })
  await pickSearchOption(screen.getByLabelText(/^Movement type/i), /Promotion/)
  await pickSearchOption(screen.getByLabelText(/^Employee/i), /Alex Santos/)
  fireEvent.change(screen.getByLabelText(/Effective date/i), { target: { value: "2027-02-01" } })
  await pickSearchOption(screen.getByLabelText(/Proposed position/i), "Manager")
  fireEvent.click(screen.getByRole("button", { name: /Create draft/i }))

  const rowButton = await screen.findByRole("button", { name: "MV-001" })
  fireEvent.click(rowButton)
  await screen.findByText(/Proposed Changes/i)
  fireEvent.click(screen.getByRole("button", { name: /Submit for approval/i }))
  await waitFor(() =>
    expect(calls.some(c => c.path.endsWith("/submit") && c.method === "POST" && c.body?.includes('"rowVersion":"AQID"'))).toBe(true),
  )
  fireEvent.click(screen.getByRole("button", { name: /Cancel movement/i }))

  await waitFor(() =>
    expect(calls.some(c => c.path.endsWith("/cancel") && c.method === "POST" && c.body?.includes('"rowVersion":"AQID"'))).toBe(true),
  )
})
