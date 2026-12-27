import { useEffect } from "react"
import { afterEach, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import { signedIn, signedOut, store } from "@/app/store/store"
import { apiRequest } from "@/services/api-client"
import { companyContext, useCompanyId } from "@/services/company-context"
import CompanySwitcher from "./CompanySwitcher"

const companyA = {
  id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  code: "ALPHA",
  legalName: "Alpha Company, Inc.",
  displayName: "Alpha Company",
  address: null,
  country: "PH",
  currency: "PHP",
  timeZone: "Asia/Manila",
  isActive: true,
  rowVersion: "AAAA",
}
const companyB = {
  ...companyA,
  id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  code: "BETA",
  legalName: "Beta Company, Inc.",
  displayName: "Beta Company",
  rowVersion: "BBBB",
}

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

function stubCompanies(companies: typeof companyA[]) {
  const api = vi.fn((input: RequestInfo | URL) => {
    const path = new URL(String(input), "http://localhost").pathname
    return Promise.resolve(path === "/api/companies/available"
      ? Response.json(companies)
      : new Response(null, { status: 404 }))
  })
  vi.stubGlobal("fetch", api)
  return api
}

function startSwitcher() {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes><Route path="*" element={<CompanySwitcher />} /></Routes>
      </MemoryRouter>
    </AppProviders>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

it("auto-selects a single authorized company and switches between two companies", async () => {
  store.dispatch(signedIn(session()))
  stubCompanies([companyA])
  const single = startSwitcher()
  const select = await screen.findByLabelText("Company")
  await waitFor(() => expect((select as HTMLSelectElement).value).toBe(companyA.id))
  expect(companyContext.id).toBe(companyA.id)
  single.unmount()
  store.dispatch(signedOut(""))
  vi.unstubAllGlobals()

  store.dispatch(signedIn(session()))
  stubCompanies([companyA, companyB])
  startSwitcher()
  const selector = (await screen.findByLabelText("Company")) as HTMLSelectElement
  await waitFor(() => expect(selector.disabled).toBe(false))
  expect(selector.value).toBe("")
  expect(screen.getByRole("option", { name: "Alpha Company (ALPHA)" })).toBeTruthy()
  expect(screen.getByRole("option", { name: "Beta Company (BETA)" })).toBeTruthy()

  const before = companyContext.generation
  fireEvent.change(selector, { target: { value: companyB.id } })
  expect(companyContext.id).toBe(companyB.id)
  expect(companyContext.generation).toBeGreaterThan(before)
  await waitFor(() => expect((screen.getByLabelText("Company") as HTMLSelectElement).value).toBe(companyB.id))
})

let queryClient: QueryClient | undefined

function CompanyProbe() {
  const client = useQueryClient()
  useEffect(() => { queryClient = client }, [client])
  const companyId = useCompanyId()
  const query = useQuery({
    queryKey: ["probe", companyId],
    queryFn: ({ signal }) => apiRequest<string>("/api/probe", { signal }),
  })
  return <p role="status">{query.isPending ? "Loading" : query.data}</p>
}

it("clears cached company data, aborts pending requests, and ignores late responses after switching", async () => {
  store.dispatch(signedIn(session()))
  companyContext.select(companyA.id)
  let resolveAlpha!: (response: Response) => void
  let alphaSignal: AbortSignal | undefined
  const api = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input), "http://localhost").pathname
    if (path !== "/api/probe") return Promise.resolve(new Response(null, { status: 404 }))
    const company = new Headers(init?.headers).get("X-Company-Id")
    if (company === companyA.id) {
      alphaSignal = init?.signal ?? undefined
      return new Promise<Response>(resolve => { resolveAlpha = resolve })
    }
    return Promise.resolve(Response.json("Beta data"))
  })
  vi.stubGlobal("fetch", api)
  queryClient = undefined

  render(<AppProviders><CompanyProbe /></AppProviders>)
  expect(await screen.findByText("Loading")).toBeTruthy()
  const alphaCall = api.mock.calls.find(([url]) => String(url).endsWith("/api/probe"))
  expect(new Headers(alphaCall![1]?.headers).get("X-Company-Id")).toBe(companyA.id)

  act(() => companyContext.select(companyB.id))
  expect(alphaSignal?.aborted).toBe(true)
  expect(queryClient!.getQueryData(["probe", companyA.id])).toBeUndefined()
  expect(await screen.findByText("Beta data")).toBeTruthy()
  const betaCall = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/probe") && new Headers(init?.headers).get("X-Company-Id") === companyB.id)
  expect(betaCall).toBeTruthy()
  expect(queryClient!.getQueryData(["probe", companyB.id])).toBe("Beta data")

  await act(async () => { resolveAlpha(Response.json("Alpha late data")) })
  await Promise.resolve()
  expect(screen.getByRole("status").textContent).toBe("Beta data")
  expect(queryClient!.getQueryData(["probe", companyA.id])).toBeUndefined()
})
