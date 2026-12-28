import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { afterEach, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { signedIn, signedOut, store } from "@/app/store/store"
import { companyContext } from "@/services/company-context"
import { testCompany, withCompanyFetch } from "@/test/company-fetch"
import ContractTypesPage from "./ContractTypesPage"
import MovementTypesPage from "./MovementTypesPage"
import type { PersonnelReferenceType } from "./personnel-api"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })
const contractPermissions = ["personnel.contract-types.read", "personnel.contract-types.manage"]
const movementPermissions = ["personnel.movement-types.read", "personnel.movement-types.manage"]

const permanent: PersonnelReferenceType = {
  id: "ct-permanent", code: "PERMANENT", name: "Permanent", description: "Regular open-ended contract.",
  isActive: true, rowVersion: "ct-rv-1",
}
const probationary: PersonnelReferenceType = {
  id: "ct-probationary", code: "PROBATIONARY", name: "Probationary", description: null,
  isActive: false, rowVersion: "ct-rv-2",
}
const promotion: PersonnelReferenceType = {
  id: "mt-promotion", code: "PROMOTION", name: "Promotion", description: "Movement to a higher position.",
  isActive: true, rowVersion: "mt-rv-1",
}

type SaveBody = {
  code: string; name: string; description: string | null; isActive: boolean; rowVersion?: string
}

function installBackend(config: { permissions?: string[] } = {}) {
  const state = {
    contractTypes: [permanent, probationary].map(item => ({ ...item })),
    movementTypes: [promotion].map(item => ({ ...item })),
  }
  const requests: Array<{ path: string; method: string; companyId: string | null; body: unknown }> = []
  const parseBody = <T,>(init?: RequestInit) => JSON.parse(String(init?.body ?? "{}")) as T

  const api = vi.fn((input: string, init?: RequestInit): Promise<Response> => {
    const url = new URL(input)
    const path = url.pathname
    const method = (init?.method ?? "GET").toUpperCase()
    const companyId = new Headers(init?.headers).get("X-Company-Id")
    const body = init?.body ? parseBody<unknown>(init) : undefined
    if (path.startsWith("/api/personnel/")) requests.push({ path, method, companyId, body })

    if (path === "/api/users/me")
      return Promise.resolve(Response.json({
        username: "ADMIN", roles: ["Administrator"],
        permissions: config.permissions ?? [...contractPermissions, ...movementPermissions],
      }))

    if (path === "/api/personnel/contract-types") {
      if (method === "GET") return Promise.resolve(Response.json(state.contractTypes))
      if (method === "POST") {
        const input = body as SaveBody
        if (state.contractTypes.some(item => item.code.toUpperCase() === input.code.toUpperCase()))
          return Promise.resolve(Response.json({ message: "A contract type with this code already exists." }, { status: 409 }))
        const created: PersonnelReferenceType = {
          id: crypto.randomUUID(), code: input.code, name: input.name, description: input.description,
          isActive: input.isActive, rowVersion: "ct-rv-new",
        }
        state.contractTypes.push(created)
        return Promise.resolve(Response.json(created))
      }
    }

    const contractMatch = path.match(/^\/api\/personnel\/contract-types\/([^/]+)$/)
    if (contractMatch && method === "PUT") {
      const target = state.contractTypes.find(item => item.id === contractMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Contract type not found." }, { status: 404 }))
      const input = body as SaveBody
      if (input.rowVersion !== target.rowVersion)
        return Promise.resolve(Response.json({ message: "This contract type changed. Refresh and try again." }, { status: 409 }))
      Object.assign(target, {
        code: input.code, name: input.name, description: input.description, isActive: input.isActive,
        rowVersion: target.rowVersion + "-next",
      })
      return Promise.resolve(Response.json(target))
    }

    const contractStatusMatch = path.match(/^\/api\/personnel\/contract-types\/([^/]+)\/status$/)
    if (contractStatusMatch && method === "PUT") {
      const target = state.contractTypes.find(item => item.id === contractStatusMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Contract type not found." }, { status: 404 }))
      const input = body as { isActive: boolean; rowVersion: string }
      if (input.rowVersion !== target.rowVersion)
        return Promise.resolve(Response.json({ message: "This contract type changed. Refresh and try again." }, { status: 409 }))
      target.isActive = input.isActive
      target.rowVersion = target.rowVersion + "-next"
      return Promise.resolve(Response.json(target))
    }

    if (path === "/api/personnel/movement-types" && method === "GET")
      return Promise.resolve(Response.json(state.movementTypes))

    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { requests, state }
}

function start(page: ReactNode, client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(<QueryClientProvider client={client}>{page}</QueryClientProvider>)
}

function rowFor(name: string) {
  const row = screen.getByRole("button", { name: "View details for " + name }).closest("li")
  if (!row) throw new Error("Row not found for " + name)
  return row
}

afterEach(() => {
  vi.unstubAllGlobals()
  companyContext.select(null)
  store.dispatch(signedOut(""))
})

it("lists, searches, validates, creates, edits and toggles contract types in the selected company", async () => {
  store.dispatch(signedIn(session()))
  companyContext.select(testCompany.id)
  const { requests, state } = installBackend()
  start(<ContractTypesPage />)

  expect(await screen.findByRole("button", { name: "View details for Permanent" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "View details for Probationary" })).toBeTruthy()
  expect(within(rowFor("Permanent")).getByText(/Regular open-ended contract\./)).toBeTruthy()

  fireEvent.change(screen.getByRole("searchbox", { name: "Search contract types" }), { target: { value: "probation" } })
  expect(screen.queryByRole("button", { name: "View details for Permanent" })).toBeNull()
  expect(screen.getByRole("button", { name: "View details for Probationary" })).toBeTruthy()
  fireEvent.change(screen.getByRole("searchbox", { name: "Search contract types" }), { target: { value: "" } })

  fireEvent.click(screen.getByRole("button", { name: "New contract type" }))
  const createDialog = within(screen.getByRole("dialog", { name: "New contract type" }))
  fireEvent.change(createDialog.getByLabelText(/Code/), { target: { value: " bad code " } })
  fireEvent.change(createDialog.getByLabelText(/Name/), { target: { value: " Internship " } })
  fireEvent.click(createDialog.getByRole("button", { name: "Contract type" }))
  expect(await createDialog.findByText(/Code may contain only letters/)).toBeTruthy()
  expect(requests.filter(request => request.method === "POST")).toHaveLength(0)

  fireEvent.change(createDialog.getByLabelText(/Code/), { target: { value: " INTERN " } })
  fireEvent.change(createDialog.getByLabelText(/Description/), { target: { value: " Temporary internship. " } })
  fireEvent.click(createDialog.getByRole("button", { name: "Contract type" }))
  await waitFor(() => expect(requests.some(request => request.method === "POST")).toBe(true))
  const createRequest = requests.find(request => request.method === "POST")!
  expect(createRequest).toMatchObject({
    path: "/api/personnel/contract-types", companyId: testCompany.id,
    body: { code: "INTERN", name: "Internship", description: "Temporary internship.", isActive: true },
  })
  expect((createRequest.body as SaveBody).rowVersion).toBeUndefined()
  const created = await screen.findByRole("dialog", { name: "Internship" })
  expect(within(created).getByText("INTERN")).toBeTruthy()
  expect(screen.getByRole("status").textContent).toContain('Contract type "Internship" saved.')
  fireEvent.click(within(created).getByRole("button", { name: "Edit" }))

  const editDialog = within(screen.getByRole("dialog", { name: "Edit contract type" }))
  fireEvent.change(editDialog.getByLabelText(/Name/), { target: { value: " Intern " } })
  fireEvent.change(editDialog.getByLabelText(/Description/), { target: { value: "" } })
  fireEvent.click(editDialog.getByRole("button", { name: "Save contract type" }))
  await waitFor(() => expect(requests.some(request => request.method === "PUT")).toBe(true))
  const editRequest = requests.find(request => request.method === "PUT")!
  expect(editRequest.path).toBe("/api/personnel/contract-types/" + state.contractTypes[2].id)
  expect(editRequest.companyId).toBe(testCompany.id)
  expect(editRequest.body).toEqual({
    code: "INTERN", name: "Intern", description: null, isActive: true, rowVersion: "ct-rv-new",
  })
  const edited = await screen.findByRole("dialog", { name: "Intern" })
  fireEvent.click(within(edited).getByRole("button", { name: "Deactivate" }))
  await waitFor(() => expect(requests.some(request => request.path.endsWith("/status"))).toBe(true))
  expect(requests.find(request => request.path.endsWith("/status"))).toMatchObject({
    path: "/api/personnel/contract-types/" + state.contractTypes[2].id + "/status", companyId: testCompany.id,
    body: { isActive: false, rowVersion: "ct-rv-new-next" },
  })
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain('Contract type "Intern" deactivated.'))
  expect(within(await screen.findByRole("dialog", { name: "Intern" })).getByRole("button", { name: "Activate" })).toBeTruthy()
})

it("uses movement type endpoints, keeps read-only users from managing, and requires a company", async () => {
  store.dispatch(signedIn(session()))
  companyContext.select(testCompany.id)
  const { requests, state } = installBackend({ permissions: ["personnel.movement-types.read"] })
  start(<MovementTypesPage />)

  expect(await screen.findByRole("button", { name: "View details for Promotion" })).toBeTruthy()
  expect(requests.filter(request => request.method === "GET").every(
    request => request.path === "/api/personnel/movement-types" && request.companyId === testCompany.id)).toBe(true)
  expect(screen.queryByRole("button", { name: "New movement type" })).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "View details for Promotion" }))
  const details = within(screen.getByRole("dialog", { name: "Promotion" }))
  expect(details.getByText("Movement to a higher position.")).toBeTruthy()
  expect(details.queryByRole("button", { name: "Deactivate" })).toBeNull()
  expect(details.queryByRole("button", { name: "Edit" })).toBeNull()
  expect(state.movementTypes).toHaveLength(1)
})

it("asks for a company selection when none is chosen", () => {
  store.dispatch(signedIn(session()))
  companyContext.select(null)
  start(<ContractTypesPage />)
  expect(screen.getByText(/Select a company in the company selector/)).toBeTruthy()
})
