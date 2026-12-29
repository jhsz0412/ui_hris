import { pickSearchOption } from "@/test/searchable-select"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, expect, it, vi } from "vitest"
import { signedIn, signedOut, store } from "@/app/store/store"
import { companyContext } from "@/services/company-context"
import { testCompany, withCompanyFetch } from "@/test/company-fetch"
import EmploymentContractsPage from "./EmploymentContractsPage"
import type { Contract } from "./contracts-api"
import { contractsApi } from "./contracts-api"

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
  render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><EmploymentContractsPage /></QueryClientProvider></MemoryRouter>)
  await screen.findByRole("button", { name: "EC-001" })
  await pickSearchOption(screen.getByLabelText("Employee filter"), /Alex Santos/)
  await waitFor(() => expect(calls.some(c => c.path.includes(`employeeId=${employeeId}`) && c.company === testCompany.id)).toBe(true))
  fireEvent.click(await screen.findByRole("button", { name: "EC-001" }))
  fireEvent.click(await screen.findByRole("button", { name: "Cancel draft" }))
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }))
  await waitFor(() => expect(calls.some(c => c.path.endsWith("/cancel") && c.method === "POST" && c.body?.includes('"rowVersion":"AQID"'))).toBe(true))
})

it("sends lifecycle changes with company scope and optimistic version", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)
  const calls: Array<{ path: string; body: string | null; company: string | null }> = []
  vi.stubGlobal("fetch", withCompanyFetch(async (input, init) => {
    const url = new URL(input)
    calls.push({ path: url.pathname + url.search, body: typeof init?.body === "string" ? init.body : null,
      company: new Headers(init?.headers).get("X-Company-Id") })
    return Response.json(url.pathname.endsWith("/expiring") ? [] : draft)
  }))
  await contractsApi.save(testCompany.id, {
    kind: "Renewal", contractNumber: "EC-002", employeeId, contractTypeId: typeId,
    startDate: "2027-01-01", endDate: "2027-12-31", notes: null, probationStartDate: null,
    probationEndDate: null, departmentId: null, positionId: null, jobTitle: null, terms: null,
    remarks: null, previousContractId: contractId, isPrimary: true,
  })
  await contractsApi.submit(testCompany.id, draft)
  await contractsApi.confirmSignature(testCompany.id, draft, "2026-01-02", "55555555-5555-5555-5555-555555555555")
  await contractsApi.terminate(testCompany.id, draft, "2026-12-01", "Mutual agreement")
  await contractsApi.expiring(testCompany.id, 45)
  expect(calls.every(call => call.company === testCompany.id)).toBe(true)
  expect(JSON.parse(calls[0].body ?? "{}")).toMatchObject({ kind: 2, previousContractId: contractId })
  expect(JSON.parse(calls[0].body ?? "{}")).not.toHaveProperty("signedDate")
  expect(calls[1]).toMatchObject({ path: `/api/personnel/contracts/${contractId}/submit`, body: '{"rowVersion":"AQID"}' })
  expect(JSON.parse(calls[2].body ?? "{}")).toMatchObject({ signedDate: "2026-01-02", rowVersion: "AQID" })
  expect(JSON.parse(calls[3].body ?? "{}")).toMatchObject({ terminationDate: "2026-12-01", reason: "Mutual agreement" })
  expect(calls[4].path).toBe("/api/personnel/contracts/expiring?withinDays=45")
})

it("confirms an approved contract with an uploaded signed document", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)
  const signedAttachmentId = "55555555-5555-5555-5555-555555555555"
  let confirmation: Record<string, string> | null = null
  vi.stubGlobal("fetch", withCompanyFetch(async (input, init) => {
    const path = new URL(input).pathname
    if (path === "/api/users/me") return Response.json({ username: "admin", roles: [], permissions: ["personnel.contracts.read", "personnel.contracts.manage"] })
    if (path.endsWith("/options")) return Response.json({ employees: [], contractTypes: [], departments: [], positions: [] })
    if (path.endsWith("/attachments")) return Response.json([{ id: signedAttachmentId, fileName: "signed.pdf", contentType: "application/pdf", fileSize: 2000, uploadedAtUtc: "2026-01-02T00:00:00Z" }])
    if (path.endsWith("/versions")) return Response.json([])
    if (path.endsWith("/confirm-signature")) { confirmation = JSON.parse(String(init?.body)); return Response.json({ ...draft, status: "Signed" }) }
    return Response.json(path === "/api/personnel/contracts" ? [{ ...draft, status: "Approved" }] : { ...draft, status: "Approved" })
  }))
  render(<MemoryRouter><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><EmploymentContractsPage /></QueryClientProvider></MemoryRouter>)
  fireEvent.click(await screen.findByRole("button", { name: "EC-001" }))
  expect(screen.getAllByText("See employee record").length).toBeGreaterThan(0)
  fireEvent.change(await screen.findByLabelText(/Signed date/), { target: { value: "2026-01-02" } })
  await pickSearchOption(screen.getByLabelText(/Signed document/), "signed.pdf")
  fireEvent.click(screen.getByRole("button", { name: "Confirm signature" }))
  await waitFor(() => expect(confirmation).toMatchObject({ signedDate: "2026-01-02", signedAttachmentId, rowVersion: "AQID" }))
})

it("prefills a Personnel contract draft from a Recruitment handoff without saving it", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)
  const departmentId = "66666666-6666-4666-8666-666666666666"
  const positionId = "77777777-7777-4777-8777-777777777777"
  const writes: string[] = []
  vi.stubGlobal("fetch", withCompanyFetch(async (input, init) => {
    const url = new URL(input)
    if (url.pathname === "/api/personnel/contracts" && init?.method === "POST") writes.push(url.pathname)
    if (url.pathname === "/api/users/me") return Response.json({ username: "admin", roles: [], permissions: ["personnel.contracts.read", "personnel.contracts.manage"] })
    if (url.pathname === "/api/personnel/contracts/options") return Response.json({
      employees: [{ id: employeeId, employeeNumber: "E001", name: "Alex Santos" }], contractTypes: [],
      departments: [{ id: departmentId, name: "Recruitment" }], positions: [{ id: positionId, name: "Recruitment Specialist" }],
    })
    if (url.pathname === "/api/personnel/contracts" && url.search) return Response.json([])
    if (url.pathname === "/api/personnel/contracts") return Response.json([])
    return new Response(null, { status: 404 })
  }))
  render(<MemoryRouter initialEntries={[{
    pathname: "/personnel/contracts",
    state: { recruitmentContractHandoff: {
      source: "recruitment", companyId: testCompany.id, employeeId, departmentId, positionId,
      startDate: "2026-03-01", jobTitle: "Recruitment Specialist", offerNumber: "OFR-012",
      terms: "Accepted offer terms",
    } },
  }]}>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><EmploymentContractsPage /></QueryClientProvider>
  </MemoryRouter>)

  expect(await screen.findByText(/Recruitment details are prefilled/)).toBeTruthy()
  const dialog = screen.getByRole("dialog")
  expect(dialog.querySelector<HTMLInputElement>("#contract-employee")?.value).toBe("E001 · Alex Santos")
  expect(dialog.querySelector<HTMLInputElement>("#startDate")?.value).toBe("2026-03-01")
  expect(dialog.querySelector<HTMLInputElement>("#contract-department")?.value).toBe("Recruitment")
  expect(dialog.querySelector<HTMLInputElement>("#contract-position")?.value).toBe("Recruitment Specialist")
  expect(dialog.querySelector<HTMLInputElement>("#contract-title")?.value).toBe("Recruitment Specialist")
  expect(dialog.querySelector<HTMLTextAreaElement>("#contract-terms")?.value).toBe("Accepted offer terms")
  expect(dialog.querySelector<HTMLTextAreaElement>("#contract-remarks")?.value).toBe("Recruitment offer: OFR-012")
  expect(writes).toEqual([])
})

it("does not open a Recruitment contract handoff without Personnel contract permission", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)
  vi.stubGlobal("fetch", withCompanyFetch(async input => {
    const url = new URL(input)
    if (url.pathname === "/api/users/me") return Response.json({ username: "reader", roles: [], permissions: ["personnel.contracts.read"] })
    if (url.pathname.endsWith("/options")) return Response.json({ employees: [], contractTypes: [], departments: [], positions: [] })
    return Response.json([])
  }))
  render(<MemoryRouter initialEntries={[{
    pathname: "/personnel/contracts",
    state: { recruitmentContractHandoff: { source: "recruitment", companyId: testCompany.id, employeeId } },
  }]}>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><EmploymentContractsPage /></QueryClientProvider>
  </MemoryRouter>)

  expect(await screen.findByText(/Personnel contract management permission is required/)).toBeTruthy()
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(screen.queryByRole("button", { name: "New contract" })).toBeNull()
})
