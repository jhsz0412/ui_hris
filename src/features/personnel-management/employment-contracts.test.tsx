import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { signedIn, signedOut, store } from "@/app/store/store"
import { companyContext } from "@/services/company-context"
import { testCompany, withCompanyFetch } from "@/test/company-fetch"
import EmploymentContractsPage from "./EmploymentContractsPage"
import type { Contract } from "./contracts-api"

const employeeId = "22222222-2222-2222-2222-222222222222"
const typeId = "33333333-3333-3333-3333-333333333333"
const contractId = "44444444-4444-4444-4444-444444444444"
const draft: Contract = {
  id: contractId, contractNumber: "EC-001", employeeId, employeeName: "Alex Santos", employeeNumber: "E001",
  contractTypeId: typeId, contractTypeName: "Regular", contractTypeCode: "REG",
  startDate: "2026-01-01", endDate: "2026-12-31", signedDate: null,
  probationStartDate: null, probationEndDate: null, departmentId: null, positionId: null,
  jobTitle: null, terms: null, remarks: null, previousContractId: null, isPrimary: true,
  status: "Draft", version: 1, createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null,
  rowVersion: "AQID",
}

afterEach(() => { vi.unstubAllGlobals(); companyContext.select(null); store.dispatch(signedOut("")) })

it("filters company contracts and cancels a draft with its row version", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)
  const calls: Array<{ path: string; method: string; company: string | null; body: string | null }> = []
  let status = "Draft"
  vi.stubGlobal("fetch", withCompanyFetch(async (input, init) => {
    const url = new URL(input)
    const method = init?.method ?? "GET"
    const path = url.pathname + url.search
    if (url.pathname === "/api/users/me") return Response.json({ username: "admin", roles: [], permissions: ["personnel.contracts.read", "personnel.contracts.manage"] })
    if (url.pathname.startsWith("/api/personnel/contracts")) calls.push({ path, method, company: new Headers(init?.headers).get("X-Company-Id"), body: typeof init?.body === "string" ? init.body : null })
    if (url.pathname === "/api/personnel/contracts/options") return Response.json({ employees: [{ id: employeeId, employeeNumber: "E001", name: "Alex Santos" }], contractTypes: [{ id: typeId, code: "REG", name: "Regular" }], departments: [], positions: [] })
    if (url.pathname === "/api/personnel/contracts") return Response.json([{ ...draft, status }])
    if (url.pathname === `/api/personnel/contracts/${contractId}`) return Response.json({ ...draft, status })
    if (url.pathname.endsWith("/versions") || url.pathname.endsWith("/attachments")) return Response.json([])
    if (url.pathname.endsWith("/cancel")) { status = "Cancelled"; return new Response(null, { status: 204 }) }
    return new Response(null, { status: 404 })
  }))
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><EmploymentContractsPage /></QueryClientProvider>)
  await screen.findByRole("button", { name: "EC-001" })
  fireEvent.change(screen.getByLabelText("Employee filter"), { target: { value: employeeId } })
  await waitFor(() => expect(calls.some(c => c.path.includes(`employeeId=${employeeId}`) && c.company === testCompany.id)).toBe(true))
  fireEvent.click(await screen.findByRole("button", { name: "EC-001" }))
  fireEvent.click(await screen.findByRole("button", { name: "Cancel draft" }))
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }))
  await waitFor(() => expect(calls.some(c => c.path.endsWith("/cancel") && c.method === "POST" && c.body?.includes('"rowVersion":"AQID"'))).toBe(true))
})
