import { pickSearchOption } from "@/test/searchable-select"
import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch } from "@/test/company-fetch"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import type {
  MenuItem,
  MenuItemPositionInput,
  MenuSection,
  NavigationAuditPage,
  NavigationOptions,
  NavigationPreview,
  NavigationTreeSection,
} from "@/features/navigation/schemas/navigation-schema"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const readOnlyPermissions = ["navigation.menus.read"]
const managePermissions = [
  "navigation.menus.read",
  "navigation.menus.manage",
  "navigation.sections.manage",
  "navigation.preview.read",
  "navigation.audit.read",
]

const workspaceSection: MenuSection = {
  id: "sec-workspace", code: "workspace", label: "Workspace", description: "Daily workspace",
  sortOrder: 10, isActive: true, itemCount: 1, rowVersion: "rv1",
}
const adminSection: MenuSection = {
  id: "sec-admin", code: "administration", label: "Administration", description: null,
  sortOrder: 20, isActive: true, itemCount: 3, rowVersion: "rv1",
}
const defaultSections = [workspaceSection, adminSection]

const dashboardItem: MenuItem = {
  id: "item-dashboard", code: "dashboard", label: "Dashboard", description: null,
  menuSectionId: workspaceSection.id, parentMenuItemId: null, icon: "LayoutDashboard", route: "/dashboard",
  externalUrl: null, menuType: 2, permissionMatchMode: 1, permissions: [], sortOrder: 10,
  isActive: true, isVisible: true, isSearchable: true, isSystem: true, openInNewTab: false, rowVersion: "rv1",
}
const identityGroup: MenuItem = {
  id: "item-identity", code: "identity", label: "Identity", description: null,
  menuSectionId: adminSection.id, parentMenuItemId: null, icon: "Shield", route: null,
  externalUrl: null, menuType: 1, permissionMatchMode: 1, permissions: [], sortOrder: 10,
  isActive: true, isVisible: true, isSearchable: false, isSystem: false, openInNewTab: false, rowVersion: "rv1",
}
const usersItem: MenuItem = {
  id: "item-users", code: "users", label: "Users", description: null,
  menuSectionId: adminSection.id, parentMenuItemId: identityGroup.id, icon: "Users", route: "/users",
  externalUrl: null, menuType: 2, permissionMatchMode: 1, permissions: ["identity.users.read"], sortOrder: 10,
  isActive: true, isVisible: true, isSearchable: true, isSystem: false, openInNewTab: false, rowVersion: "rv1",
}
const registryItem: MenuItem = {
  id: "item-registry", code: "employee-registry", label: "Employee registry", description: null,
  menuSectionId: adminSection.id, parentMenuItemId: null, icon: "UsersRound", route: "/organization/employees",
  externalUrl: null, menuType: 2, permissionMatchMode: 1, permissions: ["employees.read"], sortOrder: 20,
  isActive: true, isVisible: true, isSearchable: true, isSystem: false, openInNewTab: false, rowVersion: "rv1",
}
const menusItem: MenuItem = {
  id: "item-menus", code: "menus", label: "Menu configuration", description: null,
  menuSectionId: adminSection.id, parentMenuItemId: null, icon: "ListTree", route: "/navigation/menus",
  externalUrl: null, menuType: 2, permissionMatchMode: 1, permissions: ["navigation.menus.read"], sortOrder: 30,
  isActive: true, isVisible: true, isSearchable: true, isSystem: false, openInNewTab: false, rowVersion: "rv1",
}
const defaultItems = [dashboardItem, identityGroup, usersItem, registryItem, menusItem]

const defaultTree: NavigationTreeSection[] = [
  {
    id: "sec-workspace", code: "workspace", label: "Workspace", description: null, sortOrder: 10,
    items: [{
      id: "tree-dashboard", code: "dashboard", label: "Dashboard", description: null, icon: "LayoutDashboard",
      route: "/dashboard", externalUrl: null, menuType: 2, permissionMatchMode: 1, sortOrder: 10,
      isSearchable: true, openInNewTab: false, children: [],
    }],
  },
  {
    id: "sec-admin", code: "administration", label: "Administration", description: null, sortOrder: 20,
    items: [{
      id: "tree-identity", code: "identity", label: "Identity", description: null, icon: "Shield",
      route: null, externalUrl: null, menuType: 1, permissionMatchMode: 1, sortOrder: 10,
      isSearchable: false, openInNewTab: false, children: [
        {
          id: "tree-users", code: "users", label: "Users", description: null, icon: "Users",
          route: "/users", externalUrl: null, menuType: 2, permissionMatchMode: 1, sortOrder: 10,
          isSearchable: true, openInNewTab: false, children: [],
        },
        {
          id: "tree-roles", code: "roles", label: "Roles", description: null, icon: "ShieldCheck",
          route: "/identity/roles", externalUrl: null, menuType: 2, permissionMatchMode: 1, sortOrder: 20,
          isSearchable: true, openInNewTab: false, children: [],
        },
      ],
    }],
  },
]

const defaultOptions: NavigationOptions = {
  permissions: [
    { id: "perm-read", code: "navigation.menus.read", name: "Read navigation menus", module: "Navigation", description: null, isActive: true },
    { id: "perm-manage", code: "navigation.menus.manage", name: "Manage navigation menus", module: "Navigation", description: null, isActive: true },
    { id: "perm-roles", code: "identity.roles.read", name: "Read roles", module: "Identity", description: null, isActive: true },
    { id: "perm-legacy", code: "inventory.legacy", name: "Legacy inventory", module: "Inventory", description: null, isActive: false },
  ],
  roles: [{
    id: "role-admin", name: "Administrator", description: null, isActive: true, isSystemRole: true,
    permissionCodes: ["navigation.menus.read", "navigation.menus.manage"],
  }],
  routes: ["/dashboard", "/users", "/identity/roles", "/organization/employees", "/navigation/menus"],
}

const defaultAudit: NavigationAuditPage = {
  items: [{
    id: "audit-1", entityType: "MenuItem", entityId: "item-users", action: "Updated",
    oldValues: null, newValues: "{\"label\":\"Users\"}", performedByUserId: "user-1",
    performedAtUtc: "2026-12-24T10:00:00Z", correlationId: "corr-1",
  }],
  total: 1,
}

const defaultPreview: NavigationPreview = {
  roleIds: ["role-admin"], roles: ["Administrator"], permissions: ["navigation.menus.read", "navigation.menus.manage"],
  sections: [{
    id: "sec-preview", code: "preview", label: "Administrator menu", description: null, sortOrder: 10,
    items: [{
      id: "preview-roles", code: "roles", label: "Role management", description: null, icon: "Shield",
      route: "/identity/roles", externalUrl: null, menuType: 2, permissionMatchMode: 1, sortOrder: 10,
      isSearchable: true, openInNewTab: false, children: [],
    }],
  }],
}

type SectionBody = Omit<MenuSection, "id" | "itemCount" | "rowVersion"> & { rowVersion?: string }
type ItemBody = Omit<MenuItem, "id" | "isSystem" | "rowVersion"> & { rowVersion?: string }

type BackendConfig = {
  permissions?: string[]
  tree?: NavigationTreeSection[]
  sections?: MenuSection[]
  items?: MenuItem[]
  options?: NavigationOptions
  audit?: NavigationAuditPage
  preview?: NavigationPreview
  failSectionsOnce?: boolean
  pendingSections?: Promise<Response>
}

function installBackend(config: BackendConfig = {}) {
  const state = {
    sections: [...(config.sections ?? defaultSections)],
    items: [...(config.items ?? defaultItems)],
    tree: config.tree ?? defaultTree,
    options: config.options ?? defaultOptions,
    audit: config.audit ?? defaultAudit,
    preview: config.preview ?? defaultPreview,
  }
  let failedSections = false
  let sectionCounter = 0
  let itemCounter = 0
  const parseBody = <T,>(init?: RequestInit) => JSON.parse(String(init?.body ?? "{}")) as T

  const api = vi.fn((input: string, init?: RequestInit): Promise<Response> => {
    const url = new URL(input)
    const path = url.pathname
    const method = (init?.method ?? "GET").toUpperCase()

    if (path === "/api/users/me")
      return Promise.resolve(Response.json({
        username: "ADMIN", roles: ["Administrator"], permissions: config.permissions ?? managePermissions,
      }))
    if (path === "/api/users")
      return Promise.resolve(Response.json({ items: [], total: 0 }))
    if (path === "/api/navigation/tree")
      return Promise.resolve(Response.json(state.tree))

    if (path === "/api/navigation/sections") {
      if (method === "GET") {
        if (config.pendingSections) return config.pendingSections
        if (config.failSectionsOnce && !failedSections) {
          failedSections = true
          return Promise.resolve(Response.json({ message: "Navigation service unavailable." }, { status: 500 }))
        }
        return Promise.resolve(Response.json(state.sections))
      }
      if (method === "POST") {
        const values = parseBody<SectionBody>(init)
        const created: MenuSection = {
          id: `sec-created-${++sectionCounter}`, ...values, rowVersion: "rv1", itemCount: 0,
        }
        state.sections = [...state.sections, created]
        return Promise.resolve(Response.json(created))
      }
    }
    if (path === "/api/navigation/sections/reorder" && method === "POST") {
      const { sectionIds } = parseBody<{ sectionIds: string[] }>(init)
      state.sections = [...state.sections].sort((a, b) => sectionIds.indexOf(a.id) - sectionIds.indexOf(b.id))
      return Promise.resolve(Response.json(state.sections))
    }
    if (path.startsWith("/api/navigation/sections/")) {
      const id = path.split("/").pop()!
      if (method === "PUT") {
        const current = state.sections.find(section => section.id === id)
        if (!current) return Promise.resolve(new Response(null, { status: 404 }))
        const values = parseBody<SectionBody>(init)
        const updated: MenuSection = {
          ...current, ...values, id, rowVersion: "rv2",
          itemCount: state.items.filter(item => item.menuSectionId === id).length,
        }
        state.sections = state.sections.map(section => section.id === id ? updated : section)
        return Promise.resolve(Response.json(updated))
      }
      if (method === "DELETE") {
        state.sections = state.sections.filter(section => section.id !== id)
        return Promise.resolve(new Response(null, { status: 204 }))
      }
    }

    if (path === "/api/navigation/items") {
      if (method === "GET") return Promise.resolve(Response.json(state.items))
      if (method === "POST") {
        const values = parseBody<ItemBody>(init)
        const created: MenuItem = {
          id: `item-created-${++itemCounter}`, ...values, isSystem: false, rowVersion: "rv1",
        }
        state.items = [...state.items, created]
        return Promise.resolve(Response.json(created))
      }
    }
    if (path === "/api/navigation/items/reorder" && method === "POST") {
      const { items: positions } = parseBody<{ items: MenuItemPositionInput[] }>(init)
      state.items = state.items.map(item => {
        const position = positions.find(candidate => candidate.id === item.id)
        return position ? { ...item, ...position } : item
      })
      return Promise.resolve(Response.json(state.items))
    }
    if (path.startsWith("/api/navigation/items/")) {
      const id = path.split("/").pop()!
      if (method === "PUT") {
        const current = state.items.find(item => item.id === id)
        if (!current) return Promise.resolve(new Response(null, { status: 404 }))
        const values = parseBody<ItemBody>(init)
        const updated: MenuItem = {
          ...current, ...values, id, isSystem: current.isSystem, rowVersion: "rv2",
        }
        state.items = state.items.map(item => item.id === id ? updated : item)
        return Promise.resolve(Response.json(updated))
      }
      if (method === "DELETE") {
        state.items = state.items.filter(item => item.id !== id)
        return Promise.resolve(new Response(null, { status: 204 }))
      }
    }

    if (path === "/api/navigation/options")
      return Promise.resolve(Response.json(state.options))
    if (path === "/api/navigation/preview" && method === "POST")
      return Promise.resolve(Response.json(state.preview))
    if (path === "/api/navigation/audit" && method === "GET")
      return Promise.resolve(Response.json(state.audit))
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { api, state }
}

function start(path: string) {
  render(<AppProviders>
    <MemoryRouter initialEntries={[path]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

function main() {
  return within(screen.getByRole("main"))
}

afterEach(() => {
  vi.unstubAllGlobals()
  store.dispatch(signedOut(""))
})

it("renders the database-driven sidebar and expands groups", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: [] })
  start("/dashboard")

  const sidebar = within(await screen.findByRole("navigation", { name: "Main" }))
  const dashboardLink = await sidebar.findByRole("link", { name: "Dashboard" })
  expect(dashboardLink.getAttribute("aria-current")).toBe("page")

  const groupButton = sidebar.getByRole("button", { name: "Identity" })
  expect(groupButton.getAttribute("aria-expanded")).toBe("false")
  expect(sidebar.queryByRole("link", { name: "Users" })).toBeNull()

  fireEvent.click(groupButton)
  expect(groupButton.getAttribute("aria-expanded")).toBe("true")
  expect(sidebar.getByRole("link", { name: "Users" })).toBeTruthy()

  const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" })
  expect(within(breadcrumb).getByText("Workspace")).toBeTruthy()
  expect(within(breadcrumb).getByText("Dashboard")).toBeTruthy()
})

it("auto-expands active groups and builds breadcrumbs from the tree", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: ["identity.users.read"] })
  start("/users")

  const sidebar = within(await screen.findByRole("navigation", { name: "Main" }))
  const usersLink = await sidebar.findByRole("link", { name: "Users" })
  expect(sidebar.getByRole("button", { name: "Identity" }).getAttribute("aria-expanded")).toBe("true")
  expect(usersLink.getAttribute("aria-current")).toBe("page")

  const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" })
  await waitFor(() => expect(within(breadcrumb).getByText("Administration")).toBeTruthy())
  expect(within(breadcrumb).getByText("Identity")).toBeTruthy()
  expect(within(breadcrumb).getByText("Users").getAttribute("aria-current")).toBe("page")
  expect(await screen.findByText("No records yet.")).toBeTruthy()
})

it("toggles auto-expanded active groups closed and open again", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: ["identity.users.read"] })
  start("/users")

  const sidebar = within(await screen.findByRole("navigation", { name: "Main" }))
  const group = sidebar.getByRole("button", { name: "Identity" })
  expect(group.getAttribute("aria-expanded")).toBe("true")

  fireEvent.click(group)
  expect(group.getAttribute("aria-expanded")).toBe("false")
  expect(sidebar.queryByRole("link", { name: "Users" })).toBeNull()

  fireEvent.click(group)
  expect(group.getAttribute("aria-expanded")).toBe("true")
  expect(sidebar.getByRole("link", { name: "Users" })).toBeTruthy()
})

it("creates a section and a menu item with icon search and permission selection", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions: managePermissions })
  start("/navigation/menus")

  await screen.findByRole("heading", { name: "Menu Items Management" })
  expect(await main().findByRole("heading", { name: "Workspace" })).toBeTruthy()
  expect(await main().findByRole("heading", { name: "Administration" })).toBeTruthy()

  fireEvent.click(main().getByRole("button", { name: "New section" }))
  const sectionDialog = within(screen.getByRole("dialog", { name: "New menu section" }))
  fireEvent.change(sectionDialog.getByLabelText("Section code"), { target: { value: "reporting" } })
  fireEvent.change(sectionDialog.getByLabelText("Section label"), { target: { value: "Reporting" } })
  fireEvent.change(sectionDialog.getByLabelText("Sort order"), { target: { value: "30" } })
  fireEvent.click(sectionDialog.getByRole("button", { name: "Create section" }))

  expect(await main().findByRole("heading", { name: "Reporting" })).toBeTruthy()
  const sectionCall = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/navigation/sections") && init?.method === "POST")!
  expect(JSON.parse(String(sectionCall[1]!.body))).toMatchObject({
    code: "reporting", label: "Reporting", sortOrder: 30, isActive: true,
  })

  fireEvent.click(main().getByRole("button", { name: "New item" }))
  const itemDialog = within(screen.getByRole("dialog", { name: "New menu item" }))
  fireEvent.change(itemDialog.getByLabelText("Item code"), { target: { value: "reports" } })
  fireEvent.change(itemDialog.getByLabelText("Item label"), { target: { value: "Reports" } })

  fireEvent.click(itemDialog.getByRole("button", { name: "Choose icon" }))
  fireEvent.change(itemDialog.getByLabelText("Search icons"), { target: { value: "shieldcheck" } })
  const iconButton = await itemDialog.findByRole("button", { name: "ShieldCheck" })
  fireEvent.click(iconButton)
  expect((itemDialog.getByLabelText("Icon name") as HTMLInputElement).value).toBe("ShieldCheck")
  expect(itemDialog.getByText("Preview: ShieldCheck")).toBeTruthy()

  fireEvent.change(itemDialog.getByLabelText("Permission search"), { target: { value: "navigation" } })
  expect(itemDialog.queryByLabelText("Permission inventory.legacy")).toBeNull()
  fireEvent.click(itemDialog.getByLabelText("Permission navigation.menus.manage"))
  fireEvent.change(itemDialog.getByLabelText("Permission match mode"), { target: { value: "2" } })
  await pickSearchOption(itemDialog.getByLabelText("Internal route"), "/navigation/menus")
  fireEvent.click(itemDialog.getByRole("button", { name: "Create item" }))

  expect(await main().findByText("Reports")).toBeTruthy()
  const itemCall = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/navigation/items") && init?.method === "POST")!
  expect(JSON.parse(String(itemCall[1]!.body))).toMatchObject({
    code: "reports",
    label: "Reports",
    menuSectionId: workspaceSection.id,
    parentMenuItemId: null,
    icon: "ShieldCheck",
    route: "/navigation/menus",
    externalUrl: null,
    menuType: 2,
    permissionMatchMode: 2,
    permissions: ["navigation.menus.manage"],
    sortOrder: 10,
    isActive: true,
    isVisible: true,
    isSearchable: true,
    openInNewTab: false,
  })
})

it("reorders and reparents menu items with drag and drop", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions: managePermissions })
  start("/navigation/menus")
  await screen.findByRole("heading", { name: "Menu Items Management" })

  const registryRow = (await main().findByText("Employee registry")).closest('[draggable="true"]')!
  const groupRow = main().getByText("Identity").closest('[draggable="true"]')!
  fireEvent.dragStart(registryRow)
  fireEvent.dragOver(groupRow)
  fireEvent.drop(groupRow)

  const reorderCall = await waitFor(() => {
    const call = api.mock.calls.find(([url, init]) =>
      String(url).endsWith("/api/navigation/items/reorder") && init?.method === "POST")
    expect(call).toBeTruthy()
    return call!
  })
  const payload = JSON.parse(String(reorderCall[1]!.body)) as { items: MenuItemPositionInput[] }
  expect(payload.items.find(item => item.id === registryItem.id)).toMatchObject({
    menuSectionId: adminSection.id,
    parentMenuItemId: identityGroup.id,
  })
})

it("blocks moving a group inside its own child", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions: managePermissions })
  start("/navigation/menus")
  await screen.findByRole("heading", { name: "Menu Items Management" })

  const groupRow = main().getByText("Identity").closest('[draggable="true"]')!
  const usersRow = main().getByText("Users").closest('[draggable="true"]')!
  fireEvent.dragStart(groupRow)
  fireEvent.drop(usersRow)

  expect((await main().findByRole("alert")).textContent).toBe("A menu item cannot be moved inside itself.")
  expect(api.mock.calls.some(([url]) => String(url).endsWith("/api/navigation/items/reorder"))).toBe(false)
})

it("previews live and role-based navigation and filters audit history", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions: managePermissions })
  start("/navigation/menus")
  await screen.findByRole("heading", { name: "Menu Items Management" })

  fireEvent.click(main().getByRole("tab", { name: "Preview" }))
  expect(await main().findByRole("heading", { name: "Live navigation" })).toBeTruthy()
  expect(await main().findByRole("heading", { name: "Role preview" })).toBeTruthy()
  expect(await main().findByRole("region", { name: "Preview section Workspace" })).toBeTruthy()

  fireEvent.click(main().getByRole("checkbox", { name: "Preview role Administrator" }))
  expect(await main().findByRole("heading", { name: "Administrator menu" })).toBeTruthy()
  expect(main().getByText("Effective permissions:").parentElement?.textContent).toContain("navigation.menus.manage")
  const previewCall = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/navigation/preview") && init?.method === "POST")!
  expect(JSON.parse(String(previewCall[1]!.body))).toEqual({ roleIds: ["role-admin"] })

  fireEvent.click(main().getByRole("tab", { name: "Audit history" }))
  expect(await main().findByRole("heading", { name: "Audit history" })).toBeTruthy()
  expect(await main().findByText("Updated")).toBeTruthy()
  expect(main().getByText("MenuItem")).toBeTruthy()

  fireEvent.change(main().getByLabelText("Entity type"), { target: { value: "MenuItem" } })
  fireEvent.change(main().getByLabelText("Action"), { target: { value: "Updated" } })
  fireEvent.change(main().getByLabelText("Search audit"), { target: { value: "Users" } })
  fireEvent.click(main().getByRole("button", { name: "Apply filters" }))

  await waitFor(() => {
    const call = api.mock.calls.find(([url]) => {
      const parsed = new URL(String(url))
      return parsed.pathname === "/api/navigation/audit" && parsed.searchParams.get("search") === "Users"
    })
    expect(call).toBeTruthy()
    const parsed = new URL(String(call![0]))
    expect(parsed.searchParams.get("entityType")).toBe("MenuItem")
    expect(parsed.searchParams.get("action")).toBe("Updated")
    expect(parsed.searchParams.get("page")).toBe("1")
    expect(parsed.searchParams.get("pageSize")).toBe("25")
  })
})

it("protects system menu fields in the edit dialog", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: managePermissions })
  start("/navigation/menus")
  await screen.findByRole("heading", { name: "Menu Items Management" })

  fireEvent.click(main().getByRole("button", { name: "More actions for item Dashboard" }))
  expect((await screen.findByRole("menuitem", { name: "Delete item Dashboard" })).getAttribute("aria-disabled")).toBe("true")
  fireEvent.click(screen.getByRole("menuitem", { name: "Edit item Dashboard" }))

  const dialog = within(screen.getByRole("dialog", { name: "Edit menu item" }))
  expect(dialog.getByRole("status").textContent).toContain("protected")
  expect(dialog.getByLabelText("Item code").hasAttribute("disabled")).toBe(true)
  expect(dialog.getByLabelText("Menu type").hasAttribute("disabled")).toBe(true)
  expect(dialog.getByLabelText("Internal route").hasAttribute("disabled")).toBe(true)
  expect(dialog.getByRole("checkbox", { name: "Active" }).hasAttribute("disabled")).toBe(true)
  expect(dialog.getByRole("checkbox", { name: "Visible" }).hasAttribute("disabled")).toBe(true)
})

it("shows read-only management state without mutations", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: readOnlyPermissions })
  start("/navigation/menus")
  await screen.findByRole("heading", { name: "Menu Items Management" })

  expect((await main().findByRole("status")).textContent).toContain("read-only")
  expect(main().queryByRole("button", { name: "New section" })).toBeNull()
  expect(main().queryByRole("button", { name: "New item" })).toBeNull()
  expect(main().queryByRole("button", { name: "More actions for section Administration" })).toBeNull()
  expect(main().queryByRole("button", { name: "More actions for item Identity" })).toBeNull()
  fireEvent.click(main().getByRole("button", { name: "Show details for Users" }))
  expect(main().getByText("identity.users.read")).toBeTruthy()
  expect(main().queryByRole("tab", { name: "Preview" })).toBeNull()
  expect(main().queryByRole("tab", { name: "Audit history" })).toBeNull()
})

it("opens section controls from the overflow menu and preserves tree collapse", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: managePermissions })
  start("/navigation/menus")
  await screen.findByRole("heading", { name: "Menu Items Management" })

  fireEvent.click(main().getByRole("button", { name: "Collapse Identity" }))
  expect(main().queryByText("Users")).toBeNull()
  fireEvent.click(main().getByRole("button", { name: "Expand Identity" }))
  expect(main().getByText("Users")).toBeTruthy()

  fireEvent.click(main().getByRole("button", { name: "More actions for section Administration" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit section Administration" }))
  expect(await screen.findByRole("dialog", { name: "Edit menu section" })).toBeTruthy()
})

it("shows a forbidden state when the read permission is missing", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions: [] })
  start("/navigation/menus")

  expect((await screen.findByRole("alert")).textContent).toBe("You do not have access to this page.")
  expect(api.mock.calls.some(([url]) => String(url).includes("/api/navigation/sections"))).toBe(false)
})

it("shows a loading state while navigation configuration is pending", async () => {
  store.dispatch(signedIn(session()))
  let resolveSections!: (response: Response) => void
  const pendingSections = new Promise<Response>(resolve => { resolveSections = resolve })
  installBackend({ permissions: managePermissions, pendingSections })
  start("/navigation/menus")

  expect(await screen.findByText("Loading navigation configuration…")).toBeTruthy()
  await act(async () => resolveSections(Response.json(defaultSections)))
  expect(await main().findByRole("heading", { name: "Administration" })).toBeTruthy()
})

it("recovers from a navigation configuration error with retry", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions: managePermissions, failSectionsOnce: true })
  start("/navigation/menus")

  expect((await screen.findByRole("alert")).textContent).toBe("Navigation service unavailable.")
  fireEvent.click(main().getByRole("button", { name: "Retry" }))

  expect(await main().findByRole("heading", { name: "Administration" })).toBeTruthy()
  expect(api.mock.calls.filter(([url]) => String(url).endsWith("/api/navigation/sections"))).toHaveLength(2)
})

it("shows empty states when no navigation configuration exists", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: managePermissions, sections: [], items: [], tree: [] })
  start("/navigation/menus")

  expect(await screen.findByText("No menu sections configured yet.")).toBeTruthy()
  expect(main().getByRole("button", { name: "Create the first section" })).toBeTruthy()
  expect(main().getByRole("button", { name: "New item" }).hasAttribute("disabled")).toBe(true)
  expect(await screen.findByText("No navigation items available.")).toBeTruthy()
})
