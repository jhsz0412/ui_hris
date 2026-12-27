import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch } from "@/test/company-fetch"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import type { AuditEntry, AuditRetention } from "@/features/identity/audit/schemas/audit-schema"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const readPermissions = ["identity.audit.read"]
const managePermissions = ["identity.audit.read", "identity.audit.manage"]

const defaultEntries: AuditEntry[] = [
  {
    id: "audit-1", occurredAtUtc: "2026-12-25T08:00:00Z", eventType: "LoginSucceeded",
    outcome: "Success", actorUserId: "user-1",
  },
  {
    id: "audit-2", occurredAtUtc: "2026-12-24T08:00:00Z", eventType: "LoginFailed",
    outcome: "Failure", reasonCode: "LoginFailed",
  },
  {
    id: "audit-3", occurredAtUtc: "2026-12-23T08:00:00Z", eventType: "RoleCreated",
    outcome: "Success", metadata: "RoleCreatedAdded Audit",
  },
]

const defaultPolicy: AuditRetention = {
  isEnabled: true, value: 30, unit: 1,
  lastCleanedAtUtc: null, lastDeletedCount: null, updatedAtUtc: null, rowVersion: "rv1",
}

type BackendConfig = {
  permissions?: string[]
  rows?: AuditEntry[]
  policy?: AuditRetention
  failListOnce?: boolean
  deleteErrorOnce?: string
}

function installBackend(config: BackendConfig = {}) {
  const state = {
    entries: [...(config.rows ?? defaultEntries)],
    policy: { ...(config.policy ?? defaultPolicy) },
  }
  let failedList = false
  let failedDelete = false

  const api = vi.fn((input: string, init?: RequestInit): Promise<Response> => {
    const url = new URL(input)
    const path = url.pathname
    const method = (init?.method ?? "GET").toUpperCase()

    if (path === "/api/users/me")
      return Promise.resolve(Response.json({
        username: "ADMIN", roles: ["Administrator"], permissions: config.permissions ?? managePermissions,
      }))
    if (path === "/api/navigation/tree")
      return Promise.resolve(Response.json([]))

    if (path === "/api/identity/audit" && method === "GET") {
      if (config.failListOnce && !failedList) {
        failedList = true
        return Promise.resolve(Response.json({ message: "Audit service unavailable." }, { status: 500 }))
      }
      const search = (url.searchParams.get("search") ?? "").toLowerCase()
      const rows = search
        ? state.entries.filter(entry => [entry.eventType, entry.outcome].some(value => value.toLowerCase().includes(search)))
        : state.entries
      return Promise.resolve(Response.json({ items: rows, total: rows.length }))
    }
    if (path === "/api/identity/audit" && method === "DELETE") {
      const deleted = state.entries.length
      state.entries = []
      return Promise.resolve(Response.json({ deleted, cutoffUtc: null }))
    }
    if (path === "/api/identity/audit/retention" && method === "GET")
      return Promise.resolve(Response.json(state.policy))
    if (path === "/api/identity/audit/retention" && method === "PUT") {
      const body = JSON.parse(String(init?.body ?? "{}")) as { isEnabled: boolean; value: number; unit: 1 | 2 | 3 }
      state.policy = { ...state.policy, isEnabled: body.isEnabled, value: body.value, unit: body.unit, rowVersion: "rv2" }
      return Promise.resolve(Response.json(state.policy))
    }
    if (path === "/api/identity/audit/purge" && method === "POST") {
      const body = JSON.parse(String(init?.body ?? "{}")) as { value: number; unit: number }
      const days = body.unit === 1 ? body.value : body.unit === 2 ? body.value * 30 : body.value * 365
      const cutoff = Date.now() - days * 86400000
      const before = state.entries.length
      state.entries = state.entries.filter(entry => new Date(entry.occurredAtUtc).getTime() >= cutoff)
      return Promise.resolve(Response.json({ deleted: before - state.entries.length, cutoffUtc: new Date(cutoff).toISOString() }))
    }
    if (path.startsWith("/api/identity/audit/") && method === "DELETE") {
      const id = path.split("/").pop()!
      if (config.deleteErrorOnce && !failedDelete) {
        failedDelete = true
        return Promise.resolve(Response.json({ message: config.deleteErrorOnce }, { status: 409 }))
      }
      if (!state.entries.some(entry => entry.id === id))
        return Promise.resolve(new Response(null, { status: 404 }))
      state.entries = state.entries.filter(entry => entry.id !== id)
      return Promise.resolve(new Response(null, { status: 204 }))
    }

    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { api, state }
}

function start() {
  render(<AppProviders>
    <MemoryRouter initialEntries={["/identity/audit"]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

it("renders audit statistics and filters events by search and outcome", async () => {
  store.dispatch(signedIn(session()))
  installBackend()
  start()

  expect(await screen.findByRole("heading", { name: "Identity audit log", level: 1 })).toBeTruthy()
  expect(await screen.findByText("Showing 3 of 3 events")).toBeTruthy()
  expect(screen.getByText("Total events").nextElementSibling?.textContent).toBe("3")
  expect(screen.getByText("Success on this page").nextElementSibling?.textContent).toBe("2")
  expect(screen.getByText("Failures on this page").nextElementSibling?.textContent).toBe("1")

  fireEvent.change(screen.getByRole("searchbox", { name: "Search audit events" }), { target: { value: "Role" } })
  expect(await screen.findByText("Showing 1 of 1 event")).toBeTruthy()
  expect(screen.getByText("RoleCreated")).toBeTruthy()
  expect(screen.queryByText("LoginSucceeded")).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  expect(await screen.findByText("Showing 3 of 3 events")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Outcome"), { target: { value: "Failure" } })
  expect(screen.getByText("Showing 1 of 3 events")).toBeTruthy()
  expect(screen.getByText("LoginFailed")).toBeTruthy()
})

it("deletes one audit event after confirmation and refreshes the list", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByText("Showing 3 of 3 events")
  fireEvent.click(screen.getByRole("button", { name: "Delete audit event LoginSucceeded" }))
  const dialog = within(await screen.findByRole("dialog", { name: "Delete audit event" }))
  fireEvent.click(dialog.getByRole("button", { name: "Delete event" }))

  expect(await screen.findByText("Audit event deleted.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByText("LoginSucceeded")).toBeNull())
  expect(api.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/api/identity/audit/audit-1") && init?.method === "DELETE")).toHaveLength(1)
})

it("purges logs older than 30 days and shows the purge result", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({
    rows: [
      { id: "old", occurredAtUtc: new Date(Date.now() - 40 * 86400000).toISOString(), eventType: "OldLogin", outcome: "Success" },
      { id: "new", occurredAtUtc: new Date().toISOString(), eventType: "NewLogin", outcome: "Success" },
    ],
  })
  start()

  await screen.findByText("OldLogin")
  fireEvent.click(screen.getByRole("button", { name: "Clean up logs" }))
  const dialog = within(await screen.findByRole("dialog", { name: "Clean up audit logs" }))
  fireEvent.click(dialog.getByRole("button", { name: "Delete old logs" }))

  expect(await screen.findByText("Deleted 1 audit entry older than 30 days.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByText("OldLogin")).toBeNull())
  expect(screen.getByText("NewLogin")).toBeTruthy()
  const purgeCall = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/identity/audit/purge") && init?.method === "POST")!
  expect(JSON.parse(String(purgeCall[1]!.body))).toEqual({ value: 30, unit: 1 })
})

it("loads and updates the automatic retention policy", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByText("Showing 3 of 3 events")
  fireEvent.click(screen.getByRole("button", { name: "Retention settings" }))
  const dialog = within(await screen.findByRole("dialog", { name: "Retention settings" }))
  expect(await dialog.findByLabelText("Enable automatic deletion")).toBeTruthy()
  fireEvent.change(dialog.getByLabelText("Delete logs older than"), { target: { value: "6" } })
  fireEvent.change(dialog.getByLabelText("Unit"), { target: { value: "2" } })
  fireEvent.click(dialog.getByRole("button", { name: "Save retention settings" }))

  expect(await screen.findByText("Retention settings updated.")).toBeTruthy()
  const putCall = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/identity/audit/retention") && init?.method === "PUT")!
  expect(JSON.parse(String(putCall[1]!.body))).toEqual({
    isEnabled: true, value: 6, unit: 2, rowVersion: "rv1",
  })
})

it("shows read-only controls and recovers from a list error", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: readPermissions, failListOnce: true })
  start()

  expect((await screen.findByRole("alert")).textContent).toBe("Audit service unavailable.")
  fireEvent.click(screen.getByRole("button", { name: "Retry" }))
  expect(await screen.findByText("Showing 3 of 3 events")).toBeTruthy()
  expect(screen.getByText(/read-only access/).textContent).toContain("audit management access")
  expect(screen.queryByRole("button", { name: "Retention settings" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Clean up logs" })).toBeNull()
  expect(screen.queryByRole("button", { name: /^Delete audit event / })).toBeNull()
})
