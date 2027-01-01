import { pickSearchOption } from "@/test/searchable-select"
import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch, testCompany } from "@/test/company-fetch"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import type {
  RawAttendanceEmployeeOption,
  RawAttendanceLog,
} from "./raw-attendance-api"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const COMPANY_ID = testCompany.id
const ALEX_ID = "00000000-0000-0000-0000-000000000010"
const BEA_ID = "00000000-0000-0000-0000-000000000011"

const employees: RawAttendanceEmployeeOption[] = [
  { id: ALEX_ID, employeeNumber: "EMP-001", name: "Alex M. Santos Jr.", biometricsId: "000123", departmentId: "hr" },
  { id: BEA_ID, employeeNumber: "EMP-002", name: "Bea Cruz", biometricsId: "000456", departmentId: "operations" },
]

function makeRow(overrides: Partial<RawAttendanceLog>): RawAttendanceLog {
  return {
    companyId: COMPANY_ID,
    companyName: "Default Company",
    sourceSystem: "Simulation",
    sourceInstance: "local-simulation",
    sourceTransactionId: "SIM-20261228-0001",
    sourceRecordId: 1,
    employeeId: ALEX_ID,
    employeeNumber: "EMP-001",
    employeeName: "Alex M. Santos Jr.",
    departmentName: "Human Resources",
    biometricId: "000123",
    punchTime: "2026-12-28T07:55:00",
    punchTimeUtc: "2026-12-27T23:55:00Z",
    sourceTimeZoneId: "Asia/Manila",
    punchState: "0",
    verifyType: "1",
    workCode: "0",
    terminalSn: "SIM-TERMINAL-01",
    terminalAlias: "Simulation Terminal",
    areaAlias: "Simulation Office",
    uploadTime: "2026-12-28T07:55:00",
    importedAtUtc: "2026-12-28T00:00:00Z",
    isSimulated: true,
    ...overrides,
  }
}

const seededRows: RawAttendanceLog[] = [
  makeRow({}),
  makeRow({
    sourceTransactionId: "SIM-20261228-0002", sourceRecordId: 2,
    employeeId: BEA_ID, employeeNumber: "EMP-002", employeeName: "Bea Cruz",
    biometricId: "000456", punchTime: "2026-12-28T17:05:00",
    punchTimeUtc: "2026-12-28T09:05:00Z", punchState: "1",
    uploadTime: "2026-12-28T17:05:00",
  }),
  makeRow({
    sourceSystem: "ZKBioTime", sourceInstance: "hq-server", sourceTransactionId: "ZK-0001",
    sourceRecordId: null, employeeId: null, employeeNumber: null, employeeName: null, departmentName: null,
    biometricId: "999999", punchTime: "2026-12-29T08:00:00",
    punchTimeUtc: "2026-12-29T00:00:00Z", punchState: "0", terminalSn: "ZK-01",
    terminalAlias: "Main Gate", areaAlias: "Lobby", uploadTime: null,
    importedAtUtc: "2026-12-29T00:01:00Z", isSimulated: false,
  }),
]

function installBackend() {
  const api = vi.fn((input: string, init?: RequestInit): Promise<Response> => {
    const url = new URL(input)
    const path = url.pathname
    const method = (init?.method ?? "GET").toUpperCase()
    const json = (body: unknown, status = 200) => Promise.resolve(Response.json(body, { status }))

    if (path === "/api/users/me" && method === "GET")
      return json({
        username: "ADMIN", roles: ["Administrator"],
        permissions: ["timekeeping.attendance.read"],
      })
    if (path === "/api/navigation/tree" && method === "GET") return json([])

    if (path === "/api/timekeeping/attendance/options" && method === "GET")
      return json({ employees, timeZoneId: "Asia/Manila", companyName: "Default Company",
        departments: [{ id: "hr", name: "Human Resources" }, { id: "operations", name: "Operations" }],
        devices: [{ id: "SIM-TERMINAL-01", name: "Simulation Terminal" }, { id: "ZK-01", name: "Main Gate" }] })

    if (path === "/api/timekeeping/attendance" && method === "GET") {
      const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1)
      const pageSize = Math.max(1, Number(url.searchParams.get("pageSize") ?? "50") || 50)
      const employeeId = url.searchParams.get("employeeId")
      const fromDate = url.searchParams.get("fromDate")
      const toDate = url.searchParams.get("toDate")
      let rows = [...seededRows]
      if (employeeId) rows = rows.filter(row => row.employeeId === employeeId)
      if (fromDate) rows = rows.filter(row => row.punchTime.slice(0, 10) >= fromDate)
      if (toDate) rows = rows.filter(row => row.punchTime.slice(0, 10) <= toDate)
      const total = rows.length
      return json({
        items: rows.slice((page - 1) * pageSize, page * pageSize),
        total, page, pageSize, summary: { timeIn: rows.filter(row => row.punchState === "0").length,
          timeOut: rows.filter(row => row.punchState === "1").length, unmatched: rows.filter(row => !row.employeeId).length },
      })
    }

    return json({ message: "Not found." }, 404)
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { api }
}

function callsTo(api: { mock: { calls: unknown[][] } }, path: string, method = "GET") {
  return api.mock.calls.filter(call => {
    const url = new URL(String(call[0]))
    const init = call[1] as RequestInit | undefined
    return url.pathname === path && (init?.method ?? "GET").toUpperCase() === method
  })
}

function start() {
  render(<AppProviders>
    <MemoryRouter initialEntries={["/timekeeping/attendance"]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

it("shows individual biometric punches with sample labels and company-scoped filters", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  expect(await screen.findByRole("heading", { name: "Biometrics Data", level: 1 })).toBeTruthy()
  expect(await screen.findByText("Alex M. Santos Jr.")).toBeTruthy()
  const totals = within(screen.getByLabelText("Filtered biometric log totals"))
  expect(totals.getByText("3", { exact: true })).toBeTruthy()
  expect(totals.getByText("Unmatched records")).toBeTruthy()
  expect(screen.getByText("Sample rows contain simulated biometric punches.")).toBeTruthy()

  const alexRowElement = screen.getByText("Alex M. Santos Jr.").closest("li")
  if (!alexRowElement) throw new Error("Alex raw attendance row was not rendered.")
  const alexRow = within(alexRowElement)
  expect(alexRow.getByText("EMP-001")).toBeTruthy()
  expect(alexRow.getByText("000123")).toBeTruthy()
  expect(alexRow.getByText("2026-12-28")).toBeTruthy()
  expect(alexRow.getByText("07:55:00")).toBeTruthy()
  expect(alexRow.getByText("Time In")).toBeTruthy()
  expect(alexRow.getByText("Simulation Terminal")).toBeTruthy()
  expect(alexRow.getByText("SIM-TERMINAL-01")).toBeTruthy()
  expect(alexRow.getByText("Simulation")).toBeTruthy()
  expect(alexRow.getByText("Sample")).toBeTruthy()
  expect(alexRow.getByText("Human Resources")).toBeTruthy()
  expect(alexRow.getByText("Default Company")).toBeTruthy()

  const beaRowElement = screen.getByText("Bea Cruz").closest("li")
  if (!beaRowElement) throw new Error("Bea raw attendance row was not rendered.")
  const beaRow = within(beaRowElement)
  expect(beaRow.getByText("Time Out")).toBeTruthy()
  expect(beaRow.getByText("17:05:00")).toBeTruthy()

  const unmatchedRowElement = screen.getByText("Unmatched", { selector: "span" }).closest("li")
  if (!unmatchedRowElement) throw new Error("Unmatched raw attendance row was not rendered.")
  const unmatchedRow = within(unmatchedRowElement)
  expect(unmatchedRow.getByText("999999")).toBeTruthy()
  expect(unmatchedRow.getByText("ZKBioTime")).toBeTruthy()
  expect(unmatchedRow.getByText("Main Gate")).toBeTruthy()
  expect(unmatchedRow.getByText("Real")).toBeTruthy()

  const listCalls = callsTo(api, "/api/timekeeping/attendance")
  expect(listCalls.length).toBeGreaterThan(0)
  const listHeaders = listCalls[0][1] as RequestInit
  expect((listHeaders.headers as Record<string, string>)["X-Company-Id"]).toBe(COMPANY_ID)
  expect(new URL(String(listCalls[0][0])).searchParams.get("page")).toBe("1")
  expect(new URL(String(listCalls[0][0])).searchParams.get("pageSize")).toBe("50")
  const optionCalls = callsTo(api, "/api/timekeeping/attendance/options")
  expect(optionCalls).toHaveLength(1)
  expect((optionCalls[0][1] as RequestInit).headers).toMatchObject({ "X-Company-Id": COMPANY_ID })

  await pickSearchOption(screen.getByLabelText("Filter by employee"), /Alex M\. Santos/)
  fireEvent.change(screen.getByLabelText("From date"), { target: { value: "2026-12-28" } })
  fireEvent.change(screen.getByLabelText("To date"), { target: { value: "2026-12-28" } })
  await waitFor(() => {
    const calls = callsTo(api, "/api/timekeeping/attendance")
    const params = new URL(String(calls.at(-1)![0])).searchParams
    expect(params.get("employeeId")).toBe(ALEX_ID)
    expect(params.get("fromDate")).toBe("2026-12-28")
    expect(params.get("toDate")).toBe("2026-12-28")
    expect(params.get("page")).toBe("1")
  })
  await waitFor(() => expect(screen.queryByText("Bea Cruz")).toBeNull())
  expect(screen.getByText("Alex M. Santos Jr.")).toBeTruthy()
  expect(within(screen.getByLabelText("Filtered biometric log totals")).getAllByText("1")).toHaveLength(2)

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  expect(await screen.findByText("Bea Cruz")).toBeTruthy()
  expect(within(screen.getByLabelText("Filtered biometric log totals")).getByText("3")).toBeTruthy()
  await waitFor(() => {
    const calls = callsTo(api, "/api/timekeeping/attendance")
    const params = new URL(String(calls.at(-1)![0])).searchParams
    expect(params.has("employeeId")).toBe(false)
    expect(params.has("fromDate")).toBe(false)
    expect(params.has("toDate")).toBe(false)
  })
  await pickSearchOption(screen.getByLabelText("Filter by department"), /Human Resources/)
  await pickSearchOption(screen.getByLabelText("Filter by device"), /Simulation Terminal/)
  fireEvent.change(screen.getByLabelText("Data source"), { target: { value: "Sample" } })
  fireEvent.change(screen.getByLabelText("Employee mapping"), { target: { value: "Matched" } })
  fireEvent.change(screen.getByLabelText("Punch state"), { target: { value: "TimeIn" } })
  fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "Oldest" } })
  await waitFor(() => {
    const params = new URL(String(callsTo(api, "/api/timekeeping/attendance").at(-1)![0])).searchParams
    expect(Object.fromEntries(params)).toMatchObject({ departmentId: "hr", device: "SIM-TERMINAL-01",
      dataSource: "Sample", mapping: "Matched", punchKind: "TimeIn", sort: "Oldest", page: "1" })
  })

  expect(api.mock.calls.every(([, init]) =>
    ((init as RequestInit | undefined)?.method ?? "GET").toUpperCase() === "GET")).toBe(true)
})
