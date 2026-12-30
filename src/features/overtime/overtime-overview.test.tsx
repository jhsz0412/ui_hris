import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { EmployeeOvertimeHistory } from "./EmployeeOvertimeHistory"
import OvertimeOverviewPage from "./OvertimeOverviewPage"
import OvertimeVerificationPage from "./OvertimeVerificationPage"
import { RequestsWorkspace } from "./OvertimeRequestsPage"
import { overtimeApi, type OvertimeRequest } from "./overtime-api"
import { reportingApi, type OvertimeOverview } from "./overtime-reporting-api"
import { verificationApi } from "./verification-api"

const state = vi.hoisted(() => ({
  permissions: new Set<string>(),
  companyIds: ["company"] as string[],
}))
vi.mock("@/features/auth/hooks/use-account", () => ({
  usePermission: (permission: string) => state.permissions.has(permission),
}))
vi.mock("@/services/company-context", () => ({
  useCompanyGeneration: () => 0,
  useCompanyIds: () => state.companyIds,
  useWriteCompanyId: () => "company",
}))

beforeEach(() => {
  state.permissions = new Set()
  state.companyIds = ["company"]
})
afterEach(() => vi.restoreAllMocks())

const counts = (overrides: Partial<OvertimeOverview["counts"]> = {}): OvertimeOverview["counts"] => ({
  pendingSubmission: 21, underApproval: 22, awaitingVerification: 23, needsVerificationReview: 24,
  pendingPayroll: 25, ctoCredits: 26, ctoReconciliation: 27, policyExceptions: 28, outstandingCompensation: 29,
  ...overrides,
})
const bucket = (key: string, label: string, requested: number, approved: number, verified: number) =>
  ({ key, label, requestedMinutes: requested, approvedMinutes: approved, verifiedMinutes: verified })

const overview: OvertimeOverview = {
  from: "2027-01-31", to: "2027-02-10", counts: counts(),
  total: bucket("total", "Total", 1234, 987, 654),
  departments: [bucket("dept-1", "Operations", 111, 222, 333)],
  employments: [bucket("emp-1", "Alice", 444, 555, 666)],
  periods: [bucket("2027-02", "2027-02", 777, 888, 999)],
  classifications: [bucket("1", "Working day", 777, 888, 999)],
  departmentOptions: [{ id: "dept-1", name: "Operations" }],
  employeeOptions: [{ id: "emp-1", number: "E-01", name: "Alice" }],
}

const history = {
  open: counts(),
  requests: [{
    id: "req-1", employeeId: "emp-1", employeeName: "Alice", employeeNumber: "E-01",
    workDate: "2027-02-01", state: 1, requestedMinutes: 90,
  }],
  actualWork: [{
    verificationId: "ver-1", requestId: "req-1", workDate: "2027-02-01", approvedMinutes: 90,
    actualMinutes: 100, verifiedMinutes: 80, outcome: 0,
    compensation: [{ kind: 0, status: 0, leaveDays: null, expiresOn: null }],
  }],
}

const request: OvertimeRequest = {
  id: "req-1", workDate: "2027-02-01", state: 1, version: 2,
  plan: {
    employment: { employeeId: "emp-1", employeeNumber: "E-01", name: "Alice" },
    timeZone: "Asia/Manila", policyName: "Policy", policyRules: null,
    window: { start: "2027-02-01T18:00:00+08:00", end: "2027-02-01T20:00:00+08:00" },
    unpaidBreakMinutes: 0, requestedMinutes: 90, preferCto: false, segments: [],
    schedule: [{ date: "2027-02-01", published: true, classification: 1, shift: "Day shift", holiday: null,
      startsAt: "2027-02-01T09:00:00+08:00", endsAt: "2027-02-01T18:00:00+08:00" }],
  },
  reason: "Month-end close", exceptionReason: null, exceptions: [], evidence: [], history: [],
  approvalRequestId: null, reviewTarget: null, reviewReason: null, allowsPartialApproval: false, authorization: null,
}

function renderPage(page: React.ReactNode, entry = "/") {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[entry]}>{page}</MemoryRouter>
  </QueryClientProvider>)
}

it("renders scoped overview totals, counters, buckets, permission-gated drilldowns, and applies filters", async () => {
  state.permissions = new Set(["overtime.requests.read", "overtime.verification.read"])
  const load = vi.spyOn(reportingApi, "overview").mockResolvedValue(overview)
  const view = renderPage(<OvertimeOverviewPage />)

  expect(await screen.findByRole("heading", { name: "Overtime Overview" })).toBeTruthy()
  expect(await screen.findByText("1,234")).toBeTruthy()
  expect(screen.getByText("987")).toBeTruthy()
  expect(screen.getByText("654")).toBeTruthy()
  expect(screen.getByText("21")).toBeTruthy()
  expect(screen.getByText("27")).toBeTruthy()
  expect(screen.getByText("28")).toBeTruthy()
  expect(screen.getAllByText("Operations").length).toBeGreaterThan(0)

  const links = within(document.body)
  expect(links.getByRole("link", { name: "Submitted" }).getAttribute("href"))
    .toBe("/overtime/requests?from=2027-01-31&to=2027-02-10&state=1")
  expect(links.getByRole("link", { name: "Under approval" }).getAttribute("href"))
    .toBe("/overtime/requests?from=2027-01-31&to=2027-02-10&state=2")
  expect(links.getByRole("link", { name: "Awaiting verification" }).getAttribute("href"))
    .toBe("/overtime/verification?from=2027-01-31&to=2027-02-10&view=pending")
  expect(links.getByRole("link", { name: "Verification review" }).getAttribute("href"))
    .toBe("/overtime/verification?from=2027-01-31&to=2027-02-10&view=review")
  expect(links.getByRole("link", { name: "Pending Payroll handoff" }).getAttribute("href"))
    .toBe("/overtime/verification?from=2027-01-31&to=2027-02-10&view=payroll")
  expect(links.getByRole("link", { name: "CTO reconciliation" }).getAttribute("href"))
    .toBe("/overtime/verification?from=2027-01-31&to=2027-02-10&view=reconciliation")
  expect(links.getByRole("link", { name: "Policy exceptions" }).getAttribute("href"))
    .toBe("/overtime/requests?from=2027-01-31&to=2027-02-10")
  expect(links.queryByRole("link", { name: "Active CTO credits" })).toBeNull()
  fireEvent.change(screen.getByLabelText("Group by"), { target: { value: "employments" } })
  expect(links.getByRole("link", { name: "Alice" }).getAttribute("href"))
    .toBe("/overtime/requests?from=2027-01-31&to=2027-02-10&employee=emp-1")

  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2027-01-01" } })
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2027-01-31" } })
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "dept-1" } })
  fireEvent.change(screen.getByLabelText("Employment"), { target: { value: "emp-1" } })
  fireEvent.change(screen.getByLabelText("Work classification"), { target: { value: "2" } })
  await waitFor(() => expect(load.mock.calls.at(-1)?.[1].toString()).toBe(
    "from=2027-01-01&to=2027-01-31&employee=emp-1&department=dept-1&classification=2"))
  expect(load.mock.calls.at(-1)?.[0]).toBe("company")
  view.unmount()
})

it("hides restricted drilldown links without request or verification permission and requires one company", async () => {
  vi.spyOn(reportingApi, "overview").mockResolvedValue(overview)
  renderPage(<OvertimeOverviewPage />)
  expect(await screen.findByText("1,234")).toBeTruthy()
  expect(screen.queryByRole("link", { name: "Submitted" })).toBeNull()
  expect(screen.queryByRole("link", { name: "Awaiting verification" })).toBeNull()
  expect(screen.getByText("Policy exceptions")).toBeTruthy()
  expect(screen.queryByRole("link", { name: "Operations" })).toBeNull()
  fireEvent.change(screen.getByLabelText("Group by"), { target: { value: "employments" } })
  expect(screen.queryByRole("link", { name: "Alice" })).toBeNull()

  state.companyIds = ["company-a", "company-b"]
  const load = vi.spyOn(reportingApi, "overview")
  load.mockClear()
  const second = renderPage(<OvertimeOverviewPage />)
  expect(await screen.findByText("Select one company to view overtime totals.")).toBeTruthy()
  expect(load).not.toHaveBeenCalled()
  second.unmount()
})

it("renders employee overtime history, permission-gated links, and condensed offboarding review", async () => {
  state.permissions = new Set(["overtime.requests.read", "overtime.verification.read"])
  const load = vi.spyOn(reportingApi, "employee").mockResolvedValue(history)
  const view = renderPage(<EmployeeOvertimeHistory company="company" employee="emp-1" documents />)

  const section = await screen.findByRole("region", { name: "Employee overtime history" })
  expect(load).toHaveBeenCalledWith("company", "emp-1", expect.any(AbortSignal))
  expect(within(section).getByText("43")).toBeTruthy()
  expect(within(section).getByText("23")).toBeTruthy()
  expect(within(section).getByText("24")).toBeTruthy()
  expect(within(section).getByText("29")).toBeTruthy()
  expect(within(section).getByRole("link", { name: "Open overtime requests" }).getAttribute("href"))
    .toBe("/overtime/requests?employee=emp-1")
  expect(within(section).getByRole("link", { name: "Open overtime verification" }).getAttribute("href"))
    .toBe("/overtime/verification?employee=emp-1")
  expect(within(section).getByRole("link", { name: "Open Employee Files" }).getAttribute("href"))
    .toBe("/organization/employees/emp-1?tab=documents")
  const dates = within(section).getAllByRole("link", { name: "2027-02-01" }).map(link => link.getAttribute("href"))
  expect(dates).toEqual(["/overtime/requests?employee=emp-1&record=req-1",
    "/overtime/verification?employee=emp-1&record=ver-1"])
  expect(within(section).getByText("Submitted")).toBeTruthy()
  expect(within(section).getByText(/100 actual minutes/)).toBeTruthy()
  expect(within(section).getByText("Payroll · Pending")).toBeTruthy()
  view.unmount()

  state.permissions = new Set(["overtime.requests.read"])
  const limited = renderPage(<EmployeeOvertimeHistory company="company" employee="emp-1" />)
  const limitedSection = await screen.findByRole("region", { name: "Employee overtime history" })
  expect(within(limitedSection).getByRole("link", { name: "Open overtime requests" })).toBeTruthy()
  expect(within(limitedSection).queryByRole("link", { name: "Open overtime verification" })).toBeNull()
  expect(within(limitedSection).getAllByRole("link", { name: "2027-02-01" })).toHaveLength(1)
  expect(within(limitedSection).queryByRole("link", { name: "Open Employee Files" })).toBeNull()
  limited.unmount()

  state.permissions = new Set()
  const condensed = renderPage(<EmployeeOvertimeHistory company="company" employee="emp-1" condensed />)
  expect(await screen.findByText("Overtime review")).toBeTruthy()
  expect(screen.queryByText("Overtime request history")).toBeNull()
  expect(screen.queryByText("Verification and compensation")).toBeNull()
  expect(screen.queryByRole("link", { name: "Open overtime requests" })).toBeNull()
  expect(screen.queryByRole("link", { name: "Open overtime verification" })).toBeNull()
  expect(screen.getByText("Overtime review").closest("section")?.getAttribute("aria-label"))
    .toBe("Employee overtime history")
  condensed.unmount()
})

it("applies request employee, date, status, and record query drilldowns", async () => {
  const list = vi.spyOn(overtimeApi, "requests").mockResolvedValue([{
    id: "req-1", employeeId: "emp-1", employeeName: "Alice", employeeNumber: "E-01",
    workDate: "2027-02-01", state: 1, requestedMinutes: 90,
  }])
  const detail = vi.spyOn(overtimeApi, "request").mockResolvedValue(request)
  renderPage(<RequestsWorkspace company="company" manage={false} />,
    "/overtime/requests?from=2027-01-31&to=2027-02-10&state=1&employee=emp-1&record=req-1")

  await waitFor(() => expect(list).toHaveBeenCalledWith("company", expect.any(URLSearchParams), expect.any(AbortSignal)))
  expect(list.mock.calls[0][1].toString()).toBe("offset=0&from=2027-01-31&to=2027-02-10&state=1&employee=emp-1")
  expect((screen.getByLabelText("From") as HTMLInputElement).value).toBe("2027-01-31")
  expect((screen.getByLabelText("To") as HTMLInputElement).value).toBe("2027-02-10")
  expect((screen.getByLabelText("Status") as HTMLSelectElement).value).toBe("1")
  const dialog = await screen.findByRole("dialog", { name: "Overtime request" })
  expect(detail).toHaveBeenCalledWith("company", "req-1", expect.any(AbortSignal))
  expect(await within(dialog).findByText(/Alice · E-01/)).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Clear employment filter" }))
  await waitFor(() => expect(list.mock.calls.at(-1)?.[1].toString())
    .toBe("offset=0&from=2027-01-31&to=2027-02-10&state=1"))
})

it("applies verification employee and view query drilldowns and refreshes filters", async () => {
  const row = {
    id: "ver-1", employeeId: "emp-1", employeeName: "Alice", workDate: "2027-02-01",
    requestId: "req-1", approvedMinutes: 90, verifiedMinutes: 80, outcome: 0,
  }
  const queue = vi.spyOn(verificationApi, "queue").mockResolvedValue([row])
  const detail = vi.spyOn(verificationApi, "detail").mockResolvedValue({
    record: row, plan: null, authorization: null, history: [],
  })
  renderPage(<OvertimeVerificationPage />,
    "/overtime/verification?from=2027-01-31&to=2027-02-10&employee=emp-1&view=review&record=ver-1")

  await waitFor(() => expect(queue).toHaveBeenCalledWith("company", expect.any(URLSearchParams), expect.any(AbortSignal)))
  expect(queue.mock.calls[0][1].toString())
    .toBe("offset=0&from=2027-01-31&to=2027-02-10&employee=emp-1&view=review")
  expect((screen.getByLabelText("From") as HTMLInputElement).value).toBe("2027-01-31")
  expect((screen.getByLabelText("To") as HTMLInputElement).value).toBe("2027-02-10")
  expect((screen.getByLabelText("Status") as HTMLSelectElement).value).toBe("review")
  expect(await screen.findByRole("dialog", { name: "Actual overtime verification" })).toBeTruthy()
  expect(detail).toHaveBeenCalledWith("company", "ver-1", expect.any(AbortSignal))
  expect(await screen.findByText(/90 approved minutes · 80 verified minutes/)).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Clear employment filter" }))
  await waitFor(() => expect(queue.mock.calls.at(-1)?.[1].toString())
    .toBe("offset=0&from=2027-01-31&to=2027-02-10&view=review"))
  expect(screen.queryByRole("button", { name: "Clear employment filter" })).toBeNull()

  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "payroll" } })
  await waitFor(() => expect(queue.mock.calls.at(-1)?.[1].toString())
    .toBe("offset=0&from=2027-01-31&to=2027-02-10&view=payroll"))
})
