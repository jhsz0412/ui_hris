import { pickSearchOption } from "@/test/searchable-select"
import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch } from "@/test/company-fetch"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import type { Permission } from "@/features/identity/permissions/schemas/permission-schema"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const readPermissions = ["identity.permissions.read"]
const managePermissions = ["identity.permissions.read", "identity.permissions.manage"]

const defaultPermissions: Permission[] = [
  {
    id: "perm-users-read", code: "identity.users.read", name: "Read users", module: "Identity",
    description: "View user accounts.", isActive: true, isSystem: true, rowVersion: "rv1",
  },
  {
    id: "perm-roles-read", code: "identity.roles.read", name: "Read roles", module: "Identity",
    description: "View roles and assigned permissions.", isActive: true, isSystem: true, rowVersion: "rv1",
  },
  {
    id: "perm-inventory-reports", code: "inventory.reports.read", name: "Read inventory reports", module: "Inventory",
    description: "View inventory reports.", isActive: true, isSystem: false, rowVersion: "rv1",
  },
  {
    id: "perm-reports-custom", code: "reports.custom.read", name: "Custom report access", module: "Reporting",
    description: null, isActive: false, isSystem: false, rowVersion: "rv1",
  },
]

type PermissionBody = {
  code: string
  name: string
  module: string
  description?: string | null
  isActive: boolean
  rowVersion?: string
}

type BackendConfig = {
  permissions?: string[]
  rows?: Permission[]
  failListOnce?: boolean
  pendingList?: Promise<Response>
  rejectCreateCode?: string
  deleteErrorOnce?: string
}

function installBackend(config: BackendConfig = {}) {
  const state = { permissions: [...(config.rows ?? defaultPermissions)] }
  let failedList = false
  let failedDelete = false
  let createdCount = 0
  const parseBody = <T,>(init?: RequestInit) => JSON.parse(String(init?.body ?? "{}")) as T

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

    if (path === "/api/permissions") {
      if (method === "GET") {
        if (config.pendingList) return config.pendingList
        if (config.failListOnce && !failedList) {
          failedList = true
          return Promise.resolve(Response.json({ message: "Permissions service unavailable." }, { status: 500 }))
        }
        return Promise.resolve(Response.json(state.permissions))
      }
      if (method === "POST") {
        const values = parseBody<PermissionBody>(init)
        if (config.rejectCreateCode && values.code === config.rejectCreateCode) {
          return Promise.resolve(Response.json(
            { message: "A permission with this code already exists." },
            { status: 409 },
          ))
        }
        const created: Permission = {
          id: `perm-created-${++createdCount}`,
          code: values.code,
          name: values.name,
          module: values.module,
          description: values.description ?? null,
          isActive: values.isActive,
          isSystem: false,
          rowVersion: "rv1",
        }
        state.permissions = [...state.permissions, created]
        return Promise.resolve(Response.json(created))
      }
    }

    if (path.startsWith("/api/permissions/")) {
      const id = path.split("/").pop()!
      const current = state.permissions.find(permission => permission.id === id)
      if (!current) return Promise.resolve(new Response(null, { status: 404 }))
      if (method === "PUT") {
        const values = parseBody<PermissionBody>(init)
        const updated: Permission = {
          ...current,
          name: values.name,
          module: values.module,
          description: values.description ?? null,
          isActive: values.isActive,
          rowVersion: "rv2",
        }
        state.permissions = state.permissions.map(permission => permission.id === id ? updated : permission)
        return Promise.resolve(Response.json(updated))
      }
      if (method === "DELETE") {
        if (config.deleteErrorOnce && !failedDelete) {
          failedDelete = true
          return Promise.resolve(Response.json({ message: config.deleteErrorOnce }, { status: 409 }))
        }
        state.permissions = state.permissions.filter(permission => permission.id !== id)
        return Promise.resolve(new Response(null, { status: 204 }))
      }
    }

    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { api, state }
}

function start() {
  render(<AppProviders>
    <MemoryRouter initialEntries={["/identity/permissions"]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

async function permissionAction(code: string, action: "Edit" | "Delete") {
  const label = `${action} permission ${code}`
  const visibleAction = screen.queryByRole("menuitem", { name: label })
  if (visibleAction) return visibleAction
  const openMenu = screen.queryByRole("menu")
  if (openMenu) {
    fireEvent.keyDown(openMenu, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
  }
  fireEvent.click(screen.getByRole("button", { name: `More actions for ${code}` }))
  return screen.findByRole("menuitem", { name: label })
}

it("renders permission statistics and filters the directory", async () => {
  store.dispatch(signedIn(session()))
  installBackend()
  start()

  expect(await screen.findByRole("heading", { name: "Permissions", level: 1 })).toBeTruthy()
  expect(await screen.findByText("Showing 4 of 4 permissions")).toBeTruthy()
  expect(within(screen.getByRole("list", { name: "Permissions" })).getAllByText("Active")).toHaveLength(3)
  expect(within(screen.getByRole("list", { name: "Permissions" })).getAllByText("Inactive")).toHaveLength(1)
  expect(screen.getAllByText("System")).toHaveLength(2)

  const search = screen.getByRole("searchbox", { name: "Search permissions" })
  fireEvent.change(search, { target: { value: "inventory" } })
  expect(screen.getByText("Showing 1 of 4 permissions")).toBeTruthy()
  expect(screen.getByText("inventory.reports.read")).toBeTruthy()
  expect(screen.queryByText("identity.users.read")).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  expect(screen.getByText("Showing 4 of 4 permissions")).toBeTruthy()

  await pickSearchOption(screen.getByLabelText("Module"), "Reporting")
  expect(screen.getByText("Showing 1 of 4 permissions")).toBeTruthy()
  expect(screen.getByText("reports.custom.read")).toBeTruthy()
  expect(screen.queryByText("inventory.reports.read")).toBeNull()

  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "active" } })
  expect(screen.getByText("No matching results.")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  fireEvent.change(screen.getByLabelText("Status"), { target: { value: "inactive" } })
  expect(screen.getByText("Showing 1 of 4 permissions")).toBeTruthy()
  expect(screen.getByText("reports.custom.read")).toBeTruthy()
})

it("paginates sorted permissions and returns to a valid page after searching or deleting", async () => {
  store.dispatch(signedIn(session()))
  const rows = Array.from({ length: 26 }, (_, index) => {
    const number = String(26 - index).padStart(2, "0")
    return { ...defaultPermissions[0], id: `permission-${number}`, name: `Permission ${number}`,
      code: `custom.permission.${number}`, isSystem: false, isActive: index > 0 }
  })
  installBackend({ rows })
  start()

  expect(await screen.findByText("Showing 1–25 of 26")).toBeTruthy()
  expect(screen.queryByText("Permission 26")).toBeNull()
  const search = screen.getByRole("searchbox", { name: "Search permissions" })
  fireEvent.change(search, { target: { value: "custom.permission.26" } })
  expect(screen.getByText("Permission 26")).toBeTruthy()
  expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  fireEvent.click(screen.getByRole("button", { name: "Page 2" }))
  expect(screen.getByText("Showing 26 of 26")).toBeTruthy()
  expect(screen.queryByText("Permission 01")).toBeNull()
  fireEvent.change(search, { target: { value: "custom.permission.01" } })
  expect(screen.getByText("Permission 01")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  fireEvent.click(screen.getByRole("button", { name: "Page 2" }))
  fireEvent.click(await permissionAction("custom.permission.26", "Delete"))
  const confirmation = within(screen.getByRole("dialog", { name: "Delete permission" }))
  fireEvent.click(confirmation.getByRole("button", { name: "Delete permission" }))
  expect(await screen.findByText("Permission deleted.")).toBeTruthy()
  expect(screen.getByText("Permission 01")).toBeTruthy()
  expect(screen.queryByRole("navigation", { name: "Pagination" })).toBeNull()
})

it("validates a new permission, shows duplicate errors, and refreshes after creation", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ rejectCreateCode: "reports.custom.read" })
  start()

  await screen.findByText("Showing 4 of 4 permissions")
  fireEvent.click(screen.getByRole("button", { name: "New permission" }))
  const dialog = within(screen.getByRole("dialog", { name: "New permission" }))

  fireEvent.click(dialog.getByRole("button", { name: "Create permission" }))
  const validationMessages = (await dialog.findAllByRole("alert")).map(node => node.textContent)
  expect(validationMessages).toEqual(expect.arrayContaining([
    "Enter a permission code.",
    "Enter a permission name.",
    "Enter a module.",
  ]))

  const codeInput = dialog.getByLabelText("Permission code") as HTMLInputElement
  fireEvent.change(codeInput, { target: { value: "Reports.Custom.Read" } })
  expect(codeInput.value).toBe("reports.custom.read")
  fireEvent.change(dialog.getByLabelText("Name"), { target: { value: "Custom report access" } })
  fireEvent.change(dialog.getByLabelText("Module"), { target: { value: "Reporting" } })
  fireEvent.change(dialog.getByLabelText("Description"), { target: { value: "View the custom report." } })
  fireEvent.click(dialog.getByRole("button", { name: "Create permission" }))

  expect(await dialog.findByText("A permission with this code already exists.")).toBeTruthy()
  expect(screen.getByRole("dialog", { name: "New permission" })).toBeTruthy()

  fireEvent.change(codeInput, { target: { value: "reports.custom.export" } })
  fireEvent.click(dialog.getByRole("button", { name: "Create permission" }))

  expect(await screen.findByText("Permission created.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByText("reports.custom.export")).toBeTruthy()
  const posts = api.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/api/permissions") && init?.method === "POST")
  expect(posts).toHaveLength(2)
  expect(JSON.parse(String(posts.at(-1)![1]!.body))).toEqual({
    code: "reports.custom.export",
    name: "Custom report access",
    module: "Reporting",
    description: "View the custom report.",
    isActive: true,
  })
})

it("edits system metadata while protecting system permissions and immutable codes", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByText("Showing 4 of 4 permissions")
  const systemDelete = (await permissionAction("identity.users.read", "Delete"))
  expect(systemDelete.getAttribute("aria-disabled") === "true").toBe(true)
  expect(systemDelete.getAttribute("title")).toBe("System permissions cannot be deleted.")
  const activeCustomDelete = (await permissionAction("inventory.reports.read", "Delete"))
  expect(activeCustomDelete.getAttribute("aria-disabled") === "true").toBe(true)
  expect(activeCustomDelete.getAttribute("title")).toBe("Deactivate this permission before deleting it.")

  fireEvent.click((await permissionAction("identity.users.read", "Edit")))
  const systemDialog = within(screen.getByRole("dialog", { name: "Edit permission" }))
  expect(systemDialog.getByRole("status").textContent).toContain("system permission")
  const codeInput = systemDialog.getByLabelText("Permission code") as HTMLInputElement
  expect(codeInput.readOnly).toBe(true)
  const activeCheckbox = systemDialog.getByRole("checkbox", { name: "Active" }) as HTMLInputElement
  expect(activeCheckbox.disabled).toBe(true)
  expect(activeCheckbox.checked).toBe(true)

  fireEvent.change(systemDialog.getByLabelText("Name"), { target: { value: "Browse users" } })
  fireEvent.change(systemDialog.getByLabelText("Description"), { target: { value: "Updated user permission metadata." } })
  fireEvent.click(systemDialog.getByRole("button", { name: "Save permission" }))

  expect(await screen.findByText("Permission updated.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(screen.getByText("Browse users")).toBeTruthy()
  const systemPut = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/permissions/perm-users-read") && init?.method === "PUT")!
  expect(JSON.parse(String(systemPut[1]!.body))).toEqual({
    name: "Browse users",
    module: "Identity",
    description: "Updated user permission metadata.",
    isActive: true,
    rowVersion: "rv1",
  })

  fireEvent.click((await permissionAction("reports.custom.read", "Edit")))
  const customDialog = within(screen.getByRole("dialog", { name: "Edit permission" }))
  const customActive = customDialog.getByRole("checkbox", { name: "Active" }) as HTMLInputElement
  expect(customActive.disabled).toBe(false)
  expect(customActive.checked).toBe(false)
  fireEvent.click(customActive)
  fireEvent.change(customDialog.getByLabelText("Description"), { target: { value: "Custom report exports." } })
  fireEvent.click(customDialog.getByRole("button", { name: "Save permission" }))

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  const customPut = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/permissions/perm-reports-custom") && init?.method === "PUT")!
  expect(JSON.parse(String(customPut[1]!.body))).toEqual({
    name: "Custom report access",
    module: "Reporting",
    description: "Custom report exports.",
    isActive: true,
    rowVersion: "rv1",
  })
  expect(screen.getByText("Custom report exports.")).toBeTruthy()
})

it("confirms deletion, surfaces server conflicts, and removes the permission after success", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({
    deleteErrorOnce: "Remove this permission from roles and service accounts before deleting it.",
  })
  start()

  await screen.findByText("Showing 4 of 4 permissions")
  expect((await permissionAction("reports.custom.read", "Delete"))
    .getAttribute("aria-disabled")).not.toBe("true")

  fireEvent.click((await permissionAction("reports.custom.read", "Delete")))
  const dialog = within(screen.getByRole("dialog", { name: "Delete permission" }))
  expect(dialog.getByText("reports.custom.read")).toBeTruthy()
  fireEvent.click(dialog.getByRole("button", { name: "Delete permission" }))

  expect(await dialog.findByText(
    "Remove this permission from roles and service accounts before deleting it.",
  )).toBeTruthy()
  expect(screen.getByRole("dialog", { name: "Delete permission" })).toBeTruthy()

  fireEvent.click(dialog.getByRole("button", { name: "Delete permission" }))
  expect(await screen.findByText("Permission deleted.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(screen.queryByText("reports.custom.read")).toBeNull())
  expect(screen.getByText("Showing 3 of 3 permissions")).toBeTruthy()
  expect(api.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/api/permissions/perm-reports-custom") && init?.method === "DELETE")).toHaveLength(2)
})

it("shows a read-only directory without management controls", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: readPermissions })
  start()

  expect(await screen.findByText("Showing 4 of 4 permissions")).toBeTruthy()
  expect(screen.getByText(/read-only access/).textContent).toContain("Contact an administrator")
  expect(screen.queryByRole("button", { name: "New permission" })).toBeNull()
  expect(screen.queryByRole("button", { name: /^More actions for / })).toBeNull()
})

it("shows an error state and recovers after retry", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ failListOnce: true })
  start()

  expect((await screen.findByRole("alert")).textContent).toBe("Permissions service unavailable.")
  fireEvent.click(screen.getByRole("button", { name: "Retry" }))
  expect(await screen.findByText("Showing 4 of 4 permissions")).toBeTruthy()
  expect(api.mock.calls.filter(([url]) => String(url).endsWith("/api/permissions"))).toHaveLength(2)
})

it("shows loading and empty directory states", async () => {
  store.dispatch(signedIn(session()))
  let resolveList!: (response: Response) => void
  const pendingList = new Promise<Response>(resolve => { resolveList = resolve })
  installBackend({ rows: [], pendingList })
  start()

  expect(await screen.findByText("Loading permissions…")).toBeTruthy()
  await act(async () => resolveList(Response.json([])))
  expect(await screen.findByText("No permissions yet.")).toBeTruthy()
  expect(screen.getByRole("button", { name: "Create permission" })).toBeTruthy()
})
