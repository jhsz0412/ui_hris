import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { signedIn, signedOut, store } from "@/app/store/store"
import { companyContext } from "@/services/company-context"
import { testCompany, withCompanyFetch } from "@/test/company-fetch"
import EmploymentHistoryPage from "./EmploymentHistoryPage"
import PersonnelOverviewPage from "./PersonnelOverviewPage"

const overview = {
  activeContractsCount: 2,
  upcomingExpirationsCount: 1,
  expiredContractsCount: 0,
  pendingContractApprovalsCount: 1,
  pendingMovementApprovalsCount: 0,
  scheduledMovementsCount: 1,
  completedMovementsCount: 3,
  failedMovementsCount: 0,
  isGroupSummary: false,
  companyIds: [testCompany.id],
  upcomingExpirations: [{
    id: "contract-1",
    companyId: testCompany.id,
    companyName: testCompany.displayName,
    contractNumber: "CT-001",
    employeeId: "employee-1",
    employeeNumber: "E001",
    employeeName: "Alex Santos",
    contractTypeName: "Regular",
    endDate: "2027-01-30",
    daysRemaining: 24,
  }],
  pendingApprovals: [],
  executionFailures: [],
  recentActivity: [],
}

afterEach(() => {
  vi.unstubAllGlobals()
  companyContext.select(null)
  store.dispatch(signedOut(""))
})

function renderPage(page: React.ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {page}
    </QueryClientProvider>,
  )
}

it("loads company-scoped overview metrics and filters upcoming expirations", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)
  const paths: string[] = []
  vi.stubGlobal("fetch", withCompanyFetch(async input => {
    const url = new URL(input)
    if (url.pathname === "/api/users/me") {
      return Response.json({ username: "admin", roles: [], permissions: ["personnel.overview.read"] })
    }
    if (url.pathname === "/api/personnel/overview") {
      paths.push(url.pathname + url.search)
      return Response.json(overview)
    }
    return new Response(null, { status: 404 })
  }))

  renderPage(<PersonnelOverviewPage />)

  expect(await screen.findByText("Active contracts")).toBeTruthy()
  expect(await screen.findByText("CT-001")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Expiration window"), { target: { value: "60" } })
  await waitFor(() => expect(paths).toContain("/api/personnel/overview?withinDays=60"))
})

it("shows the read-only employment timeline with source and date filters", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)
  const paths: string[] = []
  vi.stubGlobal("fetch", withCompanyFetch(async input => {
    const url = new URL(input)
    if (url.pathname === "/api/users/me") {
      return Response.json({ username: "admin", roles: [], permissions: ["personnel.history.read"] })
    }
    if (url.pathname === "/api/personnel/history") {
      paths.push(url.pathname + url.search)
      return Response.json([{
        id: "history-1",
        companyId: testCompany.id,
        companyName: testCompany.displayName,
        employeeId: "employee-1",
        employeeNumber: "E001",
        employeeName: "Alex Santos",
        departmentId: "department-1",
        departmentName: "People",
        source: "Contract",
        eventType: "New Contract (Active)",
        effectiveDate: "2026-10-01",
        endDate: "2027-09-30",
        title: "CT-001 · Regular",
        details: "HR Manager",
        recordedAtUtc: "2026-09-28T10:00:00Z",
      }])
    }
    return new Response(null, { status: 404 })
  }))

  renderPage(<EmploymentHistoryPage />)

  expect(await screen.findByText("New Contract (Active)")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Filter by history source"), { target: { value: "Contract" } })
  fireEvent.change(screen.getByLabelText("Effective from"), { target: { value: "2026-01-01" } })
  await waitFor(() => expect(paths).toContain("/api/personnel/history?source=Contract&from=2026-01-01"))
  expect(await screen.findByText("HR Manager")).toBeTruthy()
})
