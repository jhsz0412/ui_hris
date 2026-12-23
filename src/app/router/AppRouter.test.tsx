import { afterEach, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import AppProviders from "@/app/providers/AppProviders"
import { MemoryRouter } from "react-router-dom"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })
const profile = { username: "STAFF", roles: [], permissions: [] }
function start(path = "/") {
  render(<AppProviders>
      <MemoryRouter initialEntries={[path]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

afterEach(() => {
  vi.unstubAllGlobals()
  store.dispatch(signedOut(""))
})

it("validates sign-in, loads the profile, and revokes the session on logout", async () => {
  const token = session()
  const api = vi.fn().mockResolvedValueOnce(Response.json(token))
    .mockResolvedValueOnce(Response.json({ ...profile, permissions: ["users.read"] }))
    .mockResolvedValueOnce(new Response(null, {status: 204}))
  vi.stubGlobal("fetch", api)
  start()
  fireEvent.click(await screen.findByRole("button", { name: "Sign in" }))
  expect((await screen.findByRole("alert")).textContent).toContain("username")
  expect(api).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText("Username"), {target: {value: "staff"}})
  fireEvent.change(screen.getByLabelText("Password"), {target: {value: crypto.randomUUID()}})
  fireEvent.click(screen.getByRole("button", {name: "Sign in"}))
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeTruthy()
  expect(screen.getByText("Welcome, STAFF")).toBeTruthy()
  expect(screen.getByText("User directory")).toBeTruthy()
  fireEvent.click(screen.getByText("Account settings"))
  expect(await screen.findByText("My account")).toBeTruthy()
  expect(screen.getByText("Users")).toBeTruthy()
  fireEvent.click(screen.getByText("Sign out"))
  expect(await screen.findByText("Signed out.")).toBeTruthy()
  expect(api.mock.calls[2][1].headers.Authorization).toBe("Bearer " + token.accessToken)
  expect(store.getState().session).toBeNull()
})

it("blocks direct navigation without users.read", async () => {
  store.dispatch(signedIn(session()))
  const api = vi.fn().mockResolvedValueOnce(Response.json(profile))
  vi.stubGlobal("fetch", api)
  start("/users")
  expect((await screen.findByRole("alert")).textContent).toContain("do not have access")
  expect(api).toHaveBeenCalledTimes(1)
})

it("returns to sign-in when the local lifetime ends", async () => {
  store.dispatch(signedIn({ ...session(), expiresUtc: new Date(Date.now() + 100).toISOString() }))
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(profile)))
  start()
  expect(await screen.findByText(/Session expired/)).toBeTruthy()
  expect(store.getState().session).toBeNull()
})

it("clears a rejected session", async () => {
  store.dispatch(signedIn(session()))
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, {status: 401})))
  start()
  expect(await screen.findByText(/Your session ended/)).toBeTruthy()
  expect(sessionStorage.getItem("hris.session")).toBeNull()
})

it("checks password confirmation and signs out after changing the password", async () => {
  store.dispatch(signedIn(session()))
  const api = vi.fn().mockResolvedValueOnce(Response.json(profile)).mockResolvedValueOnce(new Response(null, {status: 204}))
  vi.stubGlobal("fetch", api)
  start("/account")
  const next = crypto.randomUUID()
  fireEvent.change(await screen.findByLabelText("Current password"), {target: {value: crypto.randomUUID()}})
  fireEvent.change(screen.getByLabelText("New password"), {target: {value: next}})
  fireEvent.click(screen.getByText("Save password"))
  expect(await screen.findByText("Passwords do not match.")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Confirm new password"), {target: {value: next}})
  fireEvent.click(screen.getByText("Save password"))
  expect(await screen.findByText(/Password changed/)).toBeTruthy()
  expect(api.mock.calls[1][0]).toMatch(/change-password$/)
})

it("shows only permitted dashboard links", async () => {
  store.dispatch(signedIn(session()))
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(profile)))
  start("/dashboard")
  expect(await screen.findByText("Account settings")).toBeTruthy()
  expect(screen.queryByText("User directory")).toBeNull()
})

it("sends users who must change their password to Account", async () => {
  store.dispatch(signedIn(session()))
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json({ ...profile, mustChangePassword: true })))
  start("/dashboard")
  expect(await screen.findByText("My account")).toBeTruthy()
  expect(screen.queryByText("Dashboard")).toBeNull()
})

const directories = [
  { path: "/users", permission: "users.read", endpoint: "/api/users", row: { username: "MEMBER", isActive: true }, text: "MEMBER" },
  { path: "/identity/roles", permission: "roles.read", endpoint: "/api/roles", row: { name: "Manager", permissionIds: [] }, text: "Manager" },
  { path: "/identity/permissions", permission: "permissions.read", endpoint: "/api/permissions", row: { code: "users.read" }, text: "users.read" },
  { path: "/organization/employees", permission: "employees.read", endpoint: "/api/organization/employees",
    row: { employeeNumber: "E-01", firstName: "Alex", lastName: "Santos" }, text: "Alex Santos" },
  { path: "/organization/departments", permission: "departments.read", endpoint: "/api/organization/departments",
    row: { name: "Human Resources" }, text: "Human Resources" },
  { path: "/organization/positions", permission: "positions.read", endpoint: "/api/organization/positions",
    row: { name: "HR Officer" }, text: "HR Officer" },
]

it.each(directories)("loads $path through its authorized API", async ({ path, permission, endpoint, row, text }) => {
  const token = session()
  store.dispatch(signedIn(token))
  const api = vi.fn()
    .mockResolvedValueOnce(Response.json({ ...profile, permissions: [permission] }))
    .mockResolvedValueOnce(Response.json([{ id: crypto.randomUUID(), ...row }]))
  vi.stubGlobal("fetch", api)
  start(path)
  expect(await screen.findByText(text)).toBeTruthy()
  expect(api).toHaveBeenCalledTimes(2)
  expect(new URL(api.mock.calls[1][0]).pathname).toBe(endpoint)
  expect(api.mock.calls[1][1]).toMatchObject({ method: "GET", headers: { Authorization: "Bearer " + token.accessToken } })
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "absent" } })
  expect(screen.getByText("No matching results.")).toBeTruthy()
})

it.each(directories)("blocks $path before making unauthorized data requests", async ({ path }) => {
  store.dispatch(signedIn(session()))
  const api = vi.fn().mockResolvedValueOnce(Response.json(profile))
  vi.stubGlobal("fetch", api)
  start(path)
  expect((await screen.findByRole("alert")).textContent).toContain("do not have access")
  expect(api).toHaveBeenCalledTimes(1)
})

it("recovers from malformed employee data and shows an empty list after retry", async () => {
  store.dispatch(signedIn(session()))
  const api = vi.fn()
    .mockResolvedValueOnce(Response.json({ ...profile, permissions: ["employees.read"] }))
    .mockResolvedValueOnce(Response.json([{ id: "incomplete" }]))
    .mockResolvedValueOnce(Response.json([]))
  vi.stubGlobal("fetch", api)
  start("/organization/employees")
  expect((await screen.findByRole("alert")).textContent).toContain("invalid employee data")
  fireEvent.click(screen.getByRole("button", { name: "Retry" }))
  expect(await screen.findByText("No records yet.")).toBeTruthy()
})
