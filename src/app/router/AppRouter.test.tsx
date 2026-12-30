import { pickSearchOption } from "@/test/searchable-select"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import AppProviders from "@/app/providers/AppProviders"
import { MemoryRouter } from "react-router-dom"
import AppRouter from "@/app/router/AppRouter"
import { challenged, signedIn, signedOut, store } from "@/app/store/store"
import { companyContext } from "@/services/company-context"
// Load the route module before assertions start timing the mocked page interaction.
import "@/features/organization/companies/CompaniesPage"

const defaultCompany = { id: "11111111-1111-1111-1111-111111111111", code: "DEFAULT", displayName: "Default Company" }
let unsubscribe: () => void
beforeEach(() => { unsubscribe = store.subscribe(() => {
  if (store.getState().session && !companyContext.id) companyContext.select(defaultCompany.id)
}) })
afterEach(() => unsubscribe())

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })
const profile = { username: "STAFF", roles: [], permissions: [] }

type TestRoleRow = {
  id: string
  name: string
  permissionIds: string[]
  description: string | null
  isActive: boolean
  isSystemRole: boolean
  rowVersion: string
}

type TestUserRow = {
  id: string
  username: string
  isActive: boolean
  roleIds: string[]
  assignments: never[]
  rowVersion: string
}

const sampleNavigationTree = [
  {
    id: "section-workspace", code: "workspace", label: "Workspace", description: null, sortOrder: 10,
    items: [
      { id: "nav-dashboard", code: "dashboard", label: "Dashboard", description: null, icon: "LayoutDashboard",
        route: "/dashboard", externalUrl: null, menuType: 2, permissionMatchMode: 1, sortOrder: 10,
        isSearchable: true, openInNewTab: false, children: [] },
    ],
  },
  {
    id: "section-administration", code: "administration", label: "Administration", description: null, sortOrder: 20,
    items: [
      ["nav-users", "users", "Users", "/users"],
      ["nav-roles", "roles", "Roles", "/identity/roles"],
      ["nav-permissions", "permissions", "Permissions", "/identity/permissions"],
      ["nav-service-accounts", "service-accounts", "Service accounts", "/identity/service-accounts"],
      ["nav-audit", "audit", "Audit log", "/identity/audit"],
      ["nav-employees", "employees", "Employees", "/organization/employees"],
      ["nav-departments", "departments", "Departments", "/organization/departments"],
      ["nav-positions", "positions", "Positions", "/organization/positions"],
      ["nav-menus", "menus", "Menu items", "/navigation/menus"],
    ].map(([id, code, label, route], index) => ({
      id, code, label, description: null, icon: "Circle", route, externalUrl: null, menuType: 2,
      permissionMatchMode: 1, sortOrder: (index + 1) * 10, isSearchable: true, openInNewTab: false, children: [],
    })),
  },
]

function stubApi(api: (input: string, init?: RequestInit) => Promise<Response>) {
  vi.stubGlobal("fetch", vi.fn((input: string, init?: RequestInit) =>
    String(input).includes("/api/companies/available") ? Promise.resolve(Response.json([defaultCompany])) : String(input).includes("/api/navigation/tree")
      ? Promise.resolve(Response.json(sampleNavigationTree))
      : api(input, init)))
}

function start(path = "/") {
  render(<AppProviders>
      <MemoryRouter initialEntries={[path]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

it("validates sign-in, loads the profile, and revokes the session on logout", async () => {
  const token = session()
  const api = vi.fn().mockResolvedValueOnce(new Response(null, {status: 401}))
    .mockResolvedValueOnce(Response.json(token))
    .mockResolvedValueOnce(Response.json({ ...profile, permissions: ["identity.users.read"] }))
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
    .mockResolvedValueOnce(new Response(null, {status: 204}))
  stubApi(api)
  start()
  fireEvent.click(await screen.findByRole("button", { name: "Sign in" }))
  expect((await screen.findByRole("alert")).textContent).toContain("username")
  expect(api).toHaveBeenCalledTimes(1)
  expect(api.mock.calls[0][0]).toMatch(/users\/refresh$/)
  fireEvent.change(screen.getByLabelText("Username"), {target: {value: "staff"}})
  fireEvent.change(screen.getByLabelText("Password"), {target: {value: crypto.randomUUID()}})
  fireEvent.click(screen.getByRole("button", {name: "Sign in"}))
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeTruthy()
  expect(sessionStorage.getItem("hris.session")).toBeNull()
  expect(screen.getByText("Welcome, STAFF")).toBeTruthy()
  expect(screen.getByText("User directory")).toBeTruthy()
  fireEvent.click(screen.getByText("Account settings"))
  expect(await screen.findByText("My account")).toBeTruthy()
  expect(screen.getByText("Users")).toBeTruthy()
  fireEvent.click(screen.getAllByText("Open profile menu")[0])
  fireEvent.click(screen.getAllByText("Sign out")[0])
  expect(await screen.findByText("Signed out.")).toBeTruthy()
  expect(new Headers(api.mock.calls.find(([path]) => String(path).endsWith("/logout"))?.[1]?.headers).get("Authorization")).toBe("Bearer " + token.accessToken)
  for (const [, options] of api.mock.calls)
    expect(options).toMatchObject({ credentials: "include", headers: { "X-HRIS-CSRF": "1" } })
  expect(store.getState().session).toBeNull()
})

it("blocks direct navigation without identity.users.read", async () => {
  store.dispatch(signedIn(session()))
  const api = vi.fn().mockResolvedValueOnce(Response.json(profile))
  stubApi(api)
  start("/users")
  expect((await screen.findByRole("alert")).textContent).toContain("do not have access")
  expect(api).toHaveBeenCalledTimes(1)
})

it("returns to sign-in when the local lifetime ends", async () => {
  store.dispatch(signedIn({ ...session(), expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  stubApi(vi.fn().mockResolvedValueOnce(Response.json(profile))
    .mockResolvedValueOnce(new Response(null, {status: 401})))
  start()
  await screen.findByText("Welcome, STAFF")
  const now = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 60001)
  try {
    document.dispatchEvent(new Event("visibilitychange"))
    expect(await screen.findByText(/Session expired/)).toBeTruthy()
    expect(store.getState().session).toBeNull()
  } finally {
    now.mockRestore()
  }
})

it("clears a rejected session", async () => {
  store.dispatch(signedIn(session()))
  stubApi(vi.fn().mockResolvedValueOnce(new Response(null, {status: 401}))
    .mockResolvedValueOnce(new Response(null, {status: 401})))
  start()
  expect(await screen.findByText(/Your session ended/)).toBeTruthy()
  expect(sessionStorage.getItem("hris.session")).toBeNull()
})

it("checks password confirmation and signs out after changing the password", async () => {
  store.dispatch(signedIn(session()))
  const api = vi.fn((input: string) => {
    if (input.includes("/api/users/me")) return Promise.resolve(Response.json(profile))
    if (input.includes("/api/users/sessions")) return Promise.resolve(Response.json({ items: [], total: 0 }))
    return Promise.resolve(new Response(null, {status: 204}))
  })
  stubApi(api)
  start("/account")
  const next = crypto.randomUUID()
  fireEvent.change(await screen.findByLabelText("Current password"), {target: {value: crypto.randomUUID()}})
  fireEvent.change(screen.getByLabelText("New password"), {target: {value: next}})
  fireEvent.click(screen.getByText("Save password"))
  expect(await screen.findByText("Passwords do not match.")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Confirm new password"), {target: {value: next}})
  fireEvent.click(screen.getByText("Save password"))
  expect(await screen.findByText(/Password changed/)).toBeTruthy()
  expect(api.mock.calls.some(([url]) => String(url).endsWith("/change-password"))).toBe(true)
})

it("shows only permitted dashboard links", async () => {
  store.dispatch(signedIn(session()))
  stubApi(vi.fn().mockResolvedValueOnce(Response.json(profile)))
  start("/dashboard")
  expect(await screen.findByText("Account settings")).toBeTruthy()
  expect(screen.queryByText("User directory")).toBeNull()
})

it("restores page scrolling when an open mobile sidebar switches to desktop", async () => {
  const viewport = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal("matchMedia", vi.fn(() => viewport))
  store.dispatch(signedIn(session()))
  stubApi(vi.fn().mockResolvedValueOnce(Response.json(profile)))
  start("/dashboard")
  await screen.findByText("Welcome, STAFF")

  const toggle = screen.getByRole("button", { name: "Toggle navigation" })
  fireEvent.click(toggle)
  expect(document.body.style.overflow).toBe("hidden")

  viewport.matches = true
  act(() => { viewport.dispatchEvent(new Event("change")) })
  expect(toggle.getAttribute("aria-expanded")).toBe("false")
  expect(document.body.style.overflow).toBe("")
})

it("confirms a 204 logo upload and shows the new logo through sidebar toggles", async () => {
  const logoPath = `/api/companies/${defaultCompany.id}/logo`
  const company = { ...defaultCompany, legalName: "Default Company Inc.", isActive: true,
    country: "PH", currency: "PHP", timeZone: "Asia/Manila", rowVersion: "before", logoUrl: null }
  let uploaded = false
  let finishUpload!: () => void
  let finishRefresh!: () => void
  const refresh = new Promise<void>(resolve => { finishRefresh = resolve })
  class LogoUploadRequest {
    status = 204
    statusText = "No Content"
    responseText = ""
    upload = {}
    onload?: () => void
    open = vi.fn()
    setRequestHeader = vi.fn()
    getResponseHeader = () => null
    send() { finishUpload = () => { uploaded = true; this.onload?.() } }
  }
  vi.stubGlobal("XMLHttpRequest", LogoUploadRequest)
  const createObjectURL = vi.fn(() => `blob:logo-${crypto.randomUUID()}`)
  vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL: vi.fn() }))
  vi.stubGlobal("fetch", vi.fn(async (input: string, options?: RequestInit) => {
    const { pathname } = new URL(input)
    if (pathname === "/api/users/me") return Response.json({ ...profile, permissions: ["companies.read", "companies.manage"] })
    if (pathname === "/api/navigation/tree") return Response.json(sampleNavigationTree)
    if (pathname === "/api/companies" || pathname === "/api/companies/available") {
      if (uploaded) {
        await refresh
        return Response.json([{ ...company, logoUrl: logoPath, rowVersion: "after" }])
      }
      return Response.json([company])
    }
    if (pathname === `/api/companies/${company.id}` && options?.method === "PUT") {
      expect(JSON.parse(String(options.body)).rowVersion).toBe("after")
      return Response.json(company)
    }
    return new Response(null, { status: 404 })
  }))
  store.dispatch(signedIn(session()))
  start("/organization/companies")

  fireEvent.click(await screen.findByRole("button", { name: "More actions for Default Company" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit company" }))
  const editor = within(screen.getByRole("dialog", { name: "Edit company" }))
  const file = new File(["logo"], "company.png", { type: "image/png" })
  fireEvent.change(editor.getByLabelText(/Upload PNG or JPEG/), { target: { files: [file] } })
  expect(await editor.findByText("Uploading logo…")).toBeTruthy()
  act(() => finishUpload())
  expect(await editor.findByText("Logo uploaded successfully.")).toBeTruthy()
  expect(editor.queryByText("Uploading logo…")).toBeNull()
  expect(editor.getByRole("img", { name: "Default Company logo" })).toBeTruthy()

  const sidebar = within(screen.getByRole("complementary", { name: "Application sidebar" }))
  const headerLogo = sidebar.getAllByRole("img", { name: "Default Company logo" })[0]
  const source = headerLogo.getAttribute("src")
  expect(source).toMatch(/^blob:/)
  fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }))
  fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }))
  expect(sidebar.getAllByRole("img", { name: "Default Company logo" })[0]).toBe(headerLogo)
  expect(headerLogo.getAttribute("src")).toBe(source)

  finishRefresh()
  const save = editor.getByRole<HTMLButtonElement>("button", { name: "Save company" })
  await waitFor(() => expect(save.disabled).toBe(false))
  fireEvent.click(save)
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Edit company" })).toBeNull())
})

it("sends users who must change their password to Account", async () => {
  store.dispatch(signedIn(session()))
  stubApi(vi.fn().mockResolvedValueOnce(Response.json({ ...profile, mustChangePassword: true })))
  start("/dashboard")
  expect(await screen.findByText("My account")).toBeTruthy()
  expect(screen.queryByText("Dashboard")).toBeNull()
})

const directories = [
  { path: "/users", permission: "identity.users.read", endpoint: "/api/users", paged: true, search: "?page=1&pageSize=25",
    row: { username: "MEMBER", isActive: true }, text: "MEMBER" },
  { path: "/identity/roles", permission: "identity.roles.read", endpoint: "/api/roles", paged: false, search: "",
    row: { name: "Manager", permissionIds: [] }, text: "Manager" },
  { path: "/identity/permissions", permission: "identity.permissions.read", endpoint: "/api/permissions", paged: false, search: "",
    row: { code: "identity.users.read" }, text: "identity.users.read" },
  { path: "/identity/service-accounts", permission: "identity.services.manage", endpoint: "/api/service-accounts", paged: true, search: "?page=1&pageSize=25",
    row: { name: "HR Sync", clientId: "client-1", ownerUserId: "u1", isActive: true, createdAtUtc: new Date().toISOString() }, text: "HR Sync" },
  { path: "/identity/audit", permission: "identity.audit.read", endpoint: "/api/identity/audit", paged: true, search: "?page=1&pageSize=25",
    row: { occurredAtUtc: new Date().toISOString(), eventType: "LoginSucceeded", outcome: "Success" }, text: "LoginSucceeded" },
  { path: "/organization/employees", permission: "employees.read", endpoint: "/api/organization/employees/directory", paged: true, search: "?page=1&pageSize=20",
    row: { employeeNumber: "E-01", firstName: "Alex", lastName: "Santos" }, text: "Alex Santos" },
  { path: "/organization/departments", permission: "departments.read", endpoint: "/api/organization/departments", paged: false, search: "",
    row: { name: "Human Resources" }, text: "Human Resources" },
  { path: "/organization/positions", permission: "positions.read", endpoint: "/api/organization/positions", paged: false, search: "",
    row: { code: "HR-OFFICER", title: "HR Officer", isActive: true }, text: "HR Officer" },
]

it.each(directories)("loads $path through its authorized API", async ({ path, permission, endpoint, paged, search, row, text }) => {
  const token = session()
  store.dispatch(signedIn(token))
  const item = { id: crypto.randomUUID(), ...row }
  const api = vi.fn()
    .mockResolvedValueOnce(Response.json({ ...profile, permissions: [permission] }))
    .mockResolvedValueOnce(Response.json(paged ? { items: [item], total: 1 } : [item]))
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
  stubApi(api)
  start(path)
  expect(await screen.findByText(text)).toBeTruthy()
  expect(api).toHaveBeenCalledTimes(2)
  const url = new URL(api.mock.calls[1][0])
  expect(url.pathname).toBe(endpoint)
  expect(url.search).toBe(search)
  expect(api.mock.calls[1][1]).toMatchObject({ method: "GET", headers: { Authorization: "Bearer " + token.accessToken } })
  if (!paged || path === "/users" || path === "/identity/roles" || path === "/identity/permissions") {
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "absent" } })
    if (path === "/users") {
      expect(await screen.findByText(/No (records yet|matching results)\./)).toBeTruthy()
      expect(new URL(api.mock.calls.at(-1)![0]).searchParams.get("search")).toBe("absent")
    } else expect(await screen.findByText("No matching results.")).toBeTruthy()
  }
})

it.each(directories)("blocks $path before making unauthorized data requests", async ({ path }) => {
  store.dispatch(signedIn(session()))
  const api = vi.fn().mockResolvedValueOnce(Response.json(profile))
  stubApi(api)
  start(path)
  expect((await screen.findByRole("alert")).textContent).toContain("do not have access")
  expect(api).toHaveBeenCalledTimes(1)
})

it("recovers from malformed employee data and shows an empty list after retry", async () => {
  store.dispatch(signedIn(session()))
  const api = vi.fn()
    .mockResolvedValueOnce(Response.json({ ...profile, permissions: ["employees.read"] }))
    .mockResolvedValueOnce(Response.json({ items: [{ id: "incomplete" }], total: 1 }))
    .mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
  stubApi(api)
  start("/organization/employees")
  expect((await screen.findByRole("alert")).textContent).toContain("invalid employee data")
  fireEvent.click(screen.getByRole("button", { name: "Retry" }))
  expect(await screen.findByText("No employees yet.")).toBeTruthy()
})

it("restores a session from the refresh cookie before loading a protected route", async () => {
  const token = session()
  const api = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>((input) => {
    if (input.includes("/api/users/refresh")) return Promise.resolve(Response.json(token))
    if (input.includes("/api/users/me")) return Promise.resolve(Response.json(profile))
    return Promise.resolve(Response.json({ items: [], total: 0 }))
  })
  stubApi(api)
  start("/account")
  expect(await screen.findByText("My account")).toBeTruthy()
  expect(api.mock.calls[0]?.[1]).toMatchObject({ method: "POST", body: "{}", credentials: "include" })
  expect(new Headers(api.mock.calls[0]?.[1]?.headers).get("Authorization")).toBeNull()
  expect(new Headers(api.mock.calls[1]?.[1]?.headers).get("Authorization")).toBe("Bearer " + token.accessToken)
})

it("verifies an MFA challenge before loading the account", async () => {
  const api = vi.fn()
    .mockResolvedValueOnce(new Response(null, {status: 401}))
    .mockResolvedValueOnce(Response.json({ challengeToken: "challenge", requiresEnrollment: false }))
    .mockResolvedValueOnce(Response.json(session()))
    .mockResolvedValueOnce(Response.json(profile))
  stubApi(api)
  start("/login")
  fireEvent.change(await screen.findByLabelText("Username"), { target: { value: "staff" } })
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: crypto.randomUUID() } })
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }))
  fireEvent.change(await screen.findByLabelText("Authenticator or recovery code"), { target: { value: "012345" } })
  expect(store.getState().session).toBeNull()
  fireEvent.click(screen.getByText("Verify code"))
  expect(await screen.findByText("Welcome, STAFF")).toBeTruthy()
  expect(api.mock.calls[2][0]).toMatch(/mfa\/verify$/)
  expect(JSON.parse(api.mock.calls[2][1].body)).toEqual({ challengeToken: "challenge", code: "012345" })
  expect(new Headers(api.mock.calls[2][1]?.headers).get("Authorization")).toBeNull()
})

it.each([true, false])("enrolls an authenticator and shows recovery codes, signed in = %s", async signedInAlready => {
  const token = session()
  if (signedInAlready) store.dispatch(signedIn(token))
  else store.dispatch(challenged({ challengeToken: "challenge", requiresEnrollment: true }))
  const api = vi.fn<(input: string, init?: RequestInit) => Promise<Response>>((input) => {
    if (input.includes("/api/users/me"))
      return Promise.resolve(Response.json(signedInAlready ? profile : { challengeToken: "challenge", requiresEnrollment: true }))
    if (input.includes("/api/users/sessions"))
      return Promise.resolve(Response.json({ items: [], total: 0 }))
    if (input.includes("/api/mfa/enroll/start"))
      return Promise.resolve(Response.json({ secret: "ABCDEF", authenticatorUri: "otpauth://totp/HRIS" }))
    if (input.includes("/api/mfa/enroll/confirm"))
      return Promise.resolve(Response.json({ recoveryCodes: ["single-use"] }))
    return Promise.resolve(new Response(null, { status: 401 }))
  })
  stubApi(api)
  start(signedInAlready ? "/account" : "/login")
  fireEvent.click(await screen.findByText("Start setup"))
  expect(await screen.findByText("ABCDEF")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Authenticator code"), { target: { value: "123456" } })
  fireEvent.click(screen.getByText("Confirm setup"))
  expect(await screen.findByText("single-use")).toBeTruthy()
  const body = signedInAlready ? {} : { challengeToken: "challenge" }
  const startCall = api.mock.calls.find(call => String(call[0]).includes("/enroll/start"))!
  const confirmCall = api.mock.calls.find(call => String(call[0]).includes("/enroll/confirm"))!
  expect(JSON.parse(startCall[1]?.body as string)).toEqual(body)
  expect(JSON.parse(confirmCall[1]?.body as string)).toEqual({ ...body, code: "123456" })
  for (const call of [startCall, confirmCall])
    expect(new Headers(call[1]?.headers).get("Authorization")).toBe(signedInAlready ? "Bearer " + token.accessToken : null)
  fireEvent.click(screen.getByText("I saved my codes"))
  expect(await screen.findByText(/Authenticator enabled/)).toBeTruthy()
  expect(store.getState().session).toBeNull()
})

it.each([
  ["reset-password", "Reset password"], ["accept-invitation", "Accept invitation"],
])("submits %s with the fragment token and a validated password", async (action, label) => {
  const api = vi.fn().mockResolvedValueOnce(new Response(null, {status: 204}))
  stubApi(api)
  start("/" + action + "#token=a%2Bb")
  const input = await screen.findByLabelText("New password")
  fireEvent.change(input, { target: { value: "a".repeat(129) } })
  fireEvent.click(screen.getByRole("button", { name: label }))
  expect(await screen.findByText("Use at most 128 characters.")).toBeTruthy()
  expect(api).not.toHaveBeenCalled()
  const newPassword = crypto.randomUUID()
  fireEvent.change(input, { target: { value: newPassword } })
  fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: newPassword } })
  fireEvent.click(screen.getByRole("button", { name: label }))
  expect(await screen.findByText(/Password saved/)).toBeTruthy()
  expect(new URL(api.mock.calls[0][0]).pathname).toBe("/api/users/" + action)
  expect(JSON.parse(api.mock.calls[0][1].body)).toEqual({ token: "a+b", newPassword })
})

it("verifies email only after confirmation and keeps tokens out of the request URL", async () => {
  const api = vi.fn().mockResolvedValueOnce(new Response(null, {status: 204}))
  stubApi(api)
  start("/verify-email#token=mail-link")
  const verify = await screen.findByRole("button", { name: "Verify email" })
  expect(api).not.toHaveBeenCalled()
  fireEvent.click(verify)
  expect(await screen.findByText(/Email verified/)).toBeTruthy()
  expect(api.mock.calls[0][0]).toMatch(/users\/verify-email$/)
  expect(JSON.parse(api.mock.calls[0][1].body)).toEqual({ token: "mail-link" })
})

it("requests password recovery without disclosing account existence", async () => {
  const api = vi.fn().mockResolvedValueOnce(new Response(null, {status: 204}))
  stubApi(api)
  start("/forgot-password")
  fireEvent.change(await screen.findByLabelText("Work email"), { target: { value: "user@example.com" } })
  fireEvent.click(screen.getByText("Send reset link"))
  expect(await screen.findByText(/If this email is registered/)).toBeTruthy()
  expect(api.mock.calls[0][0]).toMatch(/users\/forgot-password$/)
  expect(JSON.parse(api.mock.calls[0][1].body)).toEqual({ email: "user@example.com" })
})

it("pages through the user directory using PageResult total", async () => {
  store.dispatch(signedIn(session()))
  const page = (username: string) => Response.json({ items: [{ id: "id", username, isActive: true }], total: 26 })
  const api = vi.fn().mockResolvedValueOnce(Response.json({ ...profile, permissions: ["identity.users.read"] }))
    .mockResolvedValueOnce(page("First")).mockResolvedValueOnce(page("Last"))
  stubApi(api)
  start("/users")
  fireEvent.click(await screen.findByRole("button", { name: "Next" }))
  expect(await screen.findByText("Last")).toBeTruthy()
  expect(screen.getByText("Showing 26 of 26")).toBeTruthy()
  expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true)
  expect(new URL(api.mock.calls[2][0]).search).toBe("?page=2&pageSize=25")
})

it("searches for an optional employee by name or number and submits the selected ID", async () => {
  store.dispatch(signedIn(session()))
  const employeeId = crypto.randomUUID()
  const api = vi.fn(async (input: string, init?: RequestInit) => {
    const { pathname } = new URL(input)
    if (pathname === "/api/users/me") return Response.json({ ...profile,
      permissions: ["identity.users.read", "identity.users.manage", "employees.read"] })
    if (pathname === "/api/organization/employees") return Response.json([
      { id: employeeId, firstName: "Maya", lastName: "Santos", employeeNumber: "EMP-042" },
      { id: crypto.randomUUID(), firstName: "Maya", lastName: "Santos", employeeNumber: "EMP-043" },
    ])
    if (pathname === "/api/users" && init?.method === "POST") return Response.json({
      id: crypto.randomUUID(), username: "maya", isActive: true, roleIds: [], assignments: [], rowVersion: "rv1",
    })
    if (pathname === "/api/users") return Response.json({ items: [], total: 0 })
    return new Response(null, { status: 404 })
  })
  stubApi(api)
  start("/users")
  fireEvent.click(await screen.findByRole("button", { name: "New user" }))
  const dialog = within(screen.getByRole("dialog", { name: "New user" }))
  const employee = await dialog.findByRole<HTMLInputElement>("combobox", { name: "Employee link (optional)" })
  act(() => employee.focus())
  fireEvent.input(employee, { inputType: "insertText", target: { value: "unmatched" } })
  expect(await dialog.findByText("No matching employees.")).toBeTruthy()
  fireEvent.keyDown(employee, { key: "Escape" })
  expect(dialog.getByRole("button", { name: "Create user" })).toBeTruthy()

  fireEvent.input(employee, { inputType: "insertText", target: { value: "maya santos" } })
  expect(await dialog.findAllByRole("option")).toHaveLength(2)
  fireEvent.click(dialog.getByRole("option", { name: "Maya Santos · EMP-043" }))
  expect(employee.value).toBe("Maya Santos · EMP-043")
  fireEvent.click(dialog.getByRole("button", { name: "Clear selection" }))
  expect(employee.value).toBe("")

  fireEvent.input(employee, { inputType: "insertText", target: { value: "emp-042" } })
  expect(await dialog.findByRole("option", { name: "Maya Santos · EMP-042" })).toBeTruthy()
  expect(dialog.queryByRole("option", { name: "Maya Santos · EMP-043" })).toBeNull()
  fireEvent.keyDown(employee, { key: "ArrowDown" })
  fireEvent.keyDown(employee, { key: "Enter" })
  expect(employee.value).toBe("Maya Santos · EMP-042")

  fireEvent.change(dialog.getByLabelText("Username"), { target: { value: "maya" } })
  fireEvent.click(dialog.getByRole("button", { name: "Create user" }))
  expect(await screen.findByText("User created.")).toBeTruthy()
  const request = api.mock.calls.find(([, init]) => init?.method === "POST")
  expect(JSON.parse(String(request?.[1]?.body)).employeeId).toBe(employeeId)
})

it("creates a user, assigns roles with department scopes, and deletes the user", async () => {
  store.dispatch(signedIn(session()))
  const deptId = crypto.randomUUID()
  const roleId = crypto.randomUUID()
  const userId = crypto.randomUUID()
  let bobId = ""
  let usersList: TestUserRow[] = [{ id: userId, username: "alice", isActive: true, roleIds: [], assignments: [], rowVersion: "rv1" }]

  const api = vi.fn((input: string, init?: RequestInit) => {
    const url = new URL(input)
    if (url.pathname === "/api/users/me")
      return Promise.resolve(Response.json({
        ...profile,
        permissions: ["identity.users.read", "identity.users.manage", "identity.roles.read", "identity.grants.manage", "departments.read"],
      }))
    if (url.pathname === "/api/users" && (!init?.method || init.method === "GET"))
      return Promise.resolve(Response.json({ items: usersList, total: usersList.length }))
    if (url.pathname === "/api/users" && init?.method === "POST") {
      bobId = crypto.randomUUID()
      const created = { id: bobId, username: "bob", isActive: true, roleIds: [], assignments: [], rowVersion: "rv2" }
      usersList = [...usersList, created]
      return Promise.resolve(Response.json(created))
    }
    if (url.pathname === `/api/users/${bobId}` && init?.method === "DELETE") {
      usersList = usersList.filter(user => user.id !== bobId)
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    if (url.pathname === "/api/roles")
      return Promise.resolve(Response.json([{ id: roleId, name: "DeptReader", permissionIds: [], isActive: true, isSystemRole: false, rowVersion: "r1" }]))
    if (url.pathname === "/api/organization/departments")
      return Promise.resolve(Response.json([{ id: deptId, name: "Engineering" }]))
    if (url.pathname === `/api/users/${userId}/roles` && init?.method === "PUT")
      return Promise.resolve(new Response(null, { status: 204 }))
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  stubApi(api)

  start("/users")
  fireEvent.click(await screen.findByRole("button", { name: "New user" }))
  fireEvent.change(screen.getByLabelText("Username"), { target: { value: "bob" } })
  fireEvent.change(screen.getByLabelText("Initial password (optional for SSO-only)"), { target: { value: "StrongPassword123!" } })
  fireEvent.click(screen.getByRole("button", { name: "Create user" }))
  expect(await screen.findByText("bob")).toBeTruthy()
  expect(await screen.findByText("User created.")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Manage user alice" }))
  fireEvent.click(await screen.findByLabelText(/DeptReader/))
  fireEvent.change(screen.getByLabelText("Scope type"), { target: { value: "3" } })
  await pickSearchOption(await screen.findByLabelText("Department"), "Engineering")
  fireEvent.click(screen.getByRole("button", { name: "Save role assignments" }))
  expect(await screen.findByText("Roles and scopes saved.")).toBeTruthy()

  const roleCall = api.mock.calls.find(([u, init]) => String(u).includes(`/api/users/${userId}/roles`) && init?.method === "PUT")!
  expect(JSON.parse(roleCall[1]!.body as string)).toEqual({
    assignments: [{ roleId, scopes: [{ scopeType: 3, departmentId: deptId }] }],
    rowVersion: "rv1",
  })

  fireEvent.click(screen.getByRole("button", { name: "Close" }))
  fireEvent.click(await screen.findByRole("button", { name: "More actions for bob" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete user bob" }))
  const dialog = within(await screen.findByRole("dialog", { name: "Delete user" }))
  fireEvent.click(dialog.getByRole("button", { name: "Delete user" }))
  expect(await screen.findByText("User deleted.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByText("bob")).toBeNull())
})

it("creates, edits, assigns permissions to, and deletes a role", async () => {
  store.dispatch(signedIn(session()))
  const roleId = crypto.randomUUID()
  const permId = crypto.randomUUID()
  let rolesList: TestRoleRow[] = [{ id: roleId, name: "Auditor", permissionIds: [], description: null, isActive: true, isSystemRole: false, rowVersion: "rv1" }]
  let reviewerId = ""

  const api = vi.fn((input: string, init?: RequestInit) => {
    const url = new URL(input)
    if (url.pathname === "/api/users/me")
      return Promise.resolve(Response.json({
        ...profile,
        permissions: ["identity.roles.read", "identity.roles.manage", "identity.permissions.read", "identity.grants.manage"],
      }))
    if (url.pathname === "/api/roles" && (!init?.method || init.method === "GET"))
      return Promise.resolve(Response.json(rolesList))
    if (url.pathname === "/api/roles" && init?.method === "POST") {
      reviewerId = crypto.randomUUID()
      const created = { id: reviewerId, name: "Reviewer", permissionIds: [], description: null, isActive: true, isSystemRole: false, rowVersion: "rv2" }
      rolesList = [...rolesList, created]
      return Promise.resolve(Response.json(created))
    }
    if (url.pathname === `/api/roles/${reviewerId}` && init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as { name: string; description: string | null; isActive: boolean }
      const updated = { id: reviewerId, name: body.name, permissionIds: [], description: body.description, isActive: body.isActive, isSystemRole: false, rowVersion: "rv3" }
      rolesList = rolesList.map(role => role.id === reviewerId ? updated : role)
      return Promise.resolve(Response.json(updated))
    }
    if (url.pathname === `/api/roles/${reviewerId}` && init?.method === "DELETE") {
      rolesList = rolesList.filter(role => role.id !== reviewerId)
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    if (url.pathname === "/api/permissions")
      return Promise.resolve(Response.json([{ id: permId, code: "identity.audit.read", name: "read audit", module: "Identity", isActive: true }]))
    if (url.pathname === `/api/roles/${reviewerId}/permissions` && init?.method === "PUT") {
      rolesList = rolesList.map(role => role.id === reviewerId ? { ...role, permissionIds: [permId], rowVersion: "rv4" } : role)
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  stubApi(api)

  start("/identity/roles")
  fireEvent.click(await screen.findByRole("button", { name: "New role" }))
  fireEvent.change(screen.getByLabelText("Role name"), { target: { value: "Reviewer" } })
  fireEvent.click(screen.getByRole("button", { name: "Create role" }))
  expect(await screen.findByText("Reviewer")).toBeTruthy()
  expect(await screen.findByText("Role created.")).toBeTruthy()

  fireEvent.click(await screen.findByRole("button", { name: "More actions for Reviewer" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit role Reviewer" }))
  fireEvent.click(await screen.findByLabelText(/identity\.audit\.read/))
  fireEvent.click(screen.getByRole("button", { name: "Save role" }))
  expect(await screen.findByText("Role updated.")).toBeTruthy()
  const permissionsCall = api.mock.calls.find(([u, init]) =>
    String(u).includes(`/api/roles/${reviewerId}/permissions`) && init?.method === "PUT")!
  expect(JSON.parse(permissionsCall[1]!.body as string)).toEqual({ ids: [permId], rowVersion: "rv3" })

  fireEvent.click(await screen.findByRole("button", { name: "More actions for Reviewer" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete role Reviewer" }))
  const dialog = within(await screen.findByRole("dialog", { name: "Delete role" }))
  fireEvent.click(dialog.getByRole("button", { name: "Delete role" }))
  expect(await screen.findByText("Role deleted.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByText("Reviewer")).toBeNull())
})

it("creates a service account and displays its one-time secret", async () => {
  store.dispatch(signedIn(session()))
  const accountId = crypto.randomUUID()
  const ownerId = crypto.randomUUID()

  const api = vi.fn((input: string, init?: RequestInit) => {
    const url = new URL(input)
    if (url.pathname === "/api/users/me")
      return Promise.resolve(Response.json({
        ...profile,
        permissions: ["identity.services.manage", "identity.users.read", "identity.grants.manage", "identity.permissions.read"],
      }))
    if (url.pathname === "/api/service-accounts" && (!init?.method || init.method === "GET"))
      return Promise.resolve(Response.json({ items: [], total: 0 }))
    if (url.pathname === "/api/users") {
      const matches = url.searchParams.get("search") === "owner"
      return Promise.resolve(Response.json({ items: matches ? [{ id: ownerId, username: "owner", isActive: true }] : [], total: matches ? 1 : 0 }))
    }
    if (url.pathname === "/api/service-accounts" && init?.method === "POST")
      return Promise.resolve(Response.json({
        id: accountId,
        clientId: "svc_123",
        credentialId: crypto.randomUUID(),
        clientSecret: "one-time-secret-value",
        credentialExpiresAtUtc: new Date(Date.now() + 86400000).toISOString(),
        rowVersion: "rv1",
      }))
    if (url.pathname === `/api/service-accounts/${accountId}`)
      return Promise.resolve(Response.json({
        account: { id: accountId, name: "Sync", clientId: "svc_123", ownerUserId: ownerId, isActive: true, createdAtUtc: new Date().toISOString(), rowVersion: "rv1" },
        credentials: [],
        grants: [],
      }))
    if (url.pathname === "/api/permissions")
      return Promise.resolve(Response.json([]))
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  stubApi(api)

  start("/identity/service-accounts")
  fireEvent.click(await screen.findByRole("button", { name: "New service account" }))
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Sync" } })
  const owner = await screen.findByRole("combobox", { name: "Owner user" })
  fireEvent.input(owner, { inputType: "insertText", target: { value: "owner" } })
  await pickSearchOption(owner, "owner")
  fireEvent.click(screen.getAllByRole("button", { name: "Create service account" }).find(button => button.getAttribute("type") === "submit")!)
  expect(await screen.findByText("one-time-secret-value")).toBeTruthy()
})

it("completes SSO sign-in on /sso/complete", async () => {
  const token = session()
  const api = vi.fn((input: string) => {
    if (input.includes("/api/sso/complete")) return Promise.resolve(Response.json(token))
    if (input.includes("/api/users/me")) return Promise.resolve(Response.json(profile))
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  stubApi(api)

  start("/sso/complete")
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeTruthy()
  expect(api.mock.calls.some(([url]) => String(url).includes("/api/sso/complete"))).toBe(true)
})
