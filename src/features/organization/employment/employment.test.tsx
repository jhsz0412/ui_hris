import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch } from "@/test/company-fetch"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import {
  selectableEmploymentStatuses,
  selectableEmploymentTypes,
} from "@/features/organization/employment/hooks/use-employment"
import type {
  EmploymentStatus,
  EmploymentType,
} from "@/features/organization/employment/schemas/employment-schema"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const managePermissions = ["employment.read", "employment.manage"]

const seededTypes: EmploymentType[] = [
  {
    id: "type-perm", code: "PERMANENT", name: "Permanent", description: "Regular open-ended employment.",
    isActive: true, sortOrder: 1, activeEmployeeCount: 1, employeeCount: 2,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "type-perm-rv",
  },
  {
    id: "type-contract", code: "CONTRACTUAL", name: "Contractual", description: "Fixed-term contractual employment.",
    isActive: true, sortOrder: 2, activeEmployeeCount: 0, employeeCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "type-contract-rv",
  },
  {
    id: "type-casual", code: "CASUAL", name: "Casual", description: null,
    isActive: false, sortOrder: 3, activeEmployeeCount: 0, employeeCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "type-casual-rv",
  },
]

const seededStatuses: EmploymentStatus[] = [
  {
    id: "status-active", code: "ACTIVE", name: "Active", description: "Currently employed and active.",
    allowsAccess: true, isActive: true, sortOrder: 1,
    allowedTransitionIds: ["status-resigned", "status-onleave"], employeeCount: 1,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "status-active-rv",
  },
  {
    id: "status-onleave", code: "ON-LEAVE", name: "On Leave", description: "Temporarily on approved leave.",
    allowsAccess: true, isActive: true, sortOrder: 2,
    allowedTransitionIds: ["status-active"], employeeCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "status-onleave-rv",
  },
  {
    id: "status-resigned", code: "RESIGNED", name: "Resigned", description: "Resigned from employment.",
    allowsAccess: false, isActive: true, sortOrder: 3,
    allowedTransitionIds: [], employeeCount: 1,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "status-resigned-rv",
  },
  {
    id: "status-inactive", code: "INACTIVE", name: "Inactive", description: "Temporarily without active duties.",
    allowsAccess: false, isActive: false, sortOrder: 4,
    allowedTransitionIds: [], employeeCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "status-inactive-rv",
  },
]

type TypeBody = {
  code: string
  name: string
  description?: string | null
  isActive: boolean
  sortOrder: number
  rowVersion?: string
}

type StatusBody = {
  code: string
  name: string
  description?: string | null
  allowsAccess: boolean
  isActive: boolean
  sortOrder: number
  allowedTransitionIds: string[]
  rowVersion?: string
}

function installBackend(config: { permissions?: string[] } = {}) {
  const state = {
    types: seededTypes.map(type => ({ ...type })),
    statuses: seededStatuses.map(status => ({ ...status, allowedTransitionIds: [...status.allowedTransitionIds] })),
  }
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

    if (path === "/api/organization/employees/directory" && method === "GET")
      return Promise.resolve(Response.json({
        items: [{
          id: "emp-1", employeeNumber: "ADM-1", firstName: "System", lastName: "Administrator",
          employmentTypeId: "type-perm", employmentStatusId: "status-active",
          employmentTypeName: "Permanent", employmentStatusName: "Active",
        }],
        total: 1,
      }))

    if (path === "/api/organization/employment-types" && method === "GET")
      return Promise.resolve(Response.json(state.types))

    if (path === "/api/organization/employment-types" && method === "POST") {
      const body = parseBody<TypeBody>(init)
      if (state.types.some(type => type.code.toUpperCase() === body.code.toUpperCase()))
        return Promise.resolve(Response.json({ message: "An employment type with this code already exists." }, { status: 409 }))
      if (state.types.some(type => type.name.toUpperCase() === body.name.toUpperCase()))
        return Promise.resolve(Response.json({ message: "An employment type with this name already exists." }, { status: 409 }))
      const created: EmploymentType = {
        id: crypto.randomUUID(), code: body.code, name: body.name, description: body.description ?? null,
        isActive: body.isActive, sortOrder: body.sortOrder, activeEmployeeCount: 0, employeeCount: 0,
        createdAtUtc: "2026-01-02T00:00:00Z", updatedAtUtc: null, rowVersion: "rv-new",
      }
      state.types.push(created)
      return Promise.resolve(Response.json(created))
    }

    const typeStatusMatch = path.match(/^\/api\/organization\/employment-types\/([^/]+)\/status$/)
    if (typeStatusMatch && method === "PUT") {
      const target = state.types.find(type => type.id === typeStatusMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Employment type not found." }, { status: 404 }))
      const body = parseBody<{ isActive: boolean; rowVersion: string }>(init)
      if (!body.isActive && target.activeEmployeeCount > 0)
        return Promise.resolve(Response.json(
          { message: "Reassign active employees before deactivating this employment type." }, { status: 409 }))
      target.isActive = body.isActive
      target.rowVersion = `${target.rowVersion}-next`
      return Promise.resolve(Response.json(target))
    }

    const typeMatch = path.match(/^\/api\/organization\/employment-types\/([^/]+)$/)
    if (typeMatch && method === "PUT") {
      const target = state.types.find(type => type.id === typeMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Employment type not found." }, { status: 404 }))
      const body = parseBody<TypeBody>(init)
      if (state.types.some(type => type.id !== target.id && type.code.toUpperCase() === body.code.toUpperCase()))
        return Promise.resolve(Response.json({ message: "An employment type with this code already exists." }, { status: 409 }))
      if (state.types.some(type => type.id !== target.id && type.name.toUpperCase() === body.name.toUpperCase()))
        return Promise.resolve(Response.json({ message: "An employment type with this name already exists." }, { status: 409 }))
      Object.assign(target, {
        code: body.code, name: body.name, description: body.description ?? null,
        isActive: body.isActive, sortOrder: body.sortOrder,
        updatedAtUtc: "2026-01-03T00:00:00Z", rowVersion: `${target.rowVersion}-next`,
      })
      return Promise.resolve(Response.json(target))
    }
    if (typeMatch && method === "DELETE") {
      const target = state.types.find(type => type.id === typeMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Employment type not found." }, { status: 404 }))
      if (target.employeeCount > 0)
        return Promise.resolve(Response.json(
          { message: "Employment types referenced by employee records cannot be deleted. Deactivate it instead." },
          { status: 409 }))
      state.types = state.types.filter(type => type.id !== target.id)
      return Promise.resolve(new Response(null, { status: 204 }))
    }

    if (path === "/api/organization/employment-statuses" && method === "GET")
      return Promise.resolve(Response.json(state.statuses))

    if (path === "/api/organization/employment-statuses" && method === "POST") {
      const body = parseBody<StatusBody>(init)
      if (state.statuses.some(status => status.code.toUpperCase() === body.code.toUpperCase()))
        return Promise.resolve(Response.json({ message: "An employment status with this code already exists." }, { status: 409 }))
      if (state.statuses.some(status => status.name.toUpperCase() === body.name.toUpperCase()))
        return Promise.resolve(Response.json({ message: "An employment status with this name already exists." }, { status: 409 }))
      const created: EmploymentStatus = {
        id: crypto.randomUUID(), code: body.code, name: body.name, description: body.description ?? null,
        allowsAccess: body.allowsAccess, isActive: body.isActive, sortOrder: body.sortOrder,
        allowedTransitionIds: body.allowedTransitionIds, employeeCount: 0,
        createdAtUtc: "2026-01-02T00:00:00Z", updatedAtUtc: null, rowVersion: "status-new",
      }
      state.statuses.push(created)
      return Promise.resolve(Response.json(created))
    }

    const statusStateMatch = path.match(/^\/api\/organization\/employment-statuses\/([^/]+)\/status$/)
    if (statusStateMatch && method === "PUT") {
      const target = state.statuses.find(status => status.id === statusStateMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Employment status not found." }, { status: 404 }))
      const body = parseBody<{ isActive: boolean; rowVersion: string }>(init)
      if (!body.isActive && target.employeeCount > 0 && target.allowsAccess)
        return Promise.resolve(Response.json(
          { message: "Reassign active employees before deactivating this employment status." }, { status: 409 }))
      target.isActive = body.isActive
      target.rowVersion = `${target.rowVersion}-next`
      return Promise.resolve(Response.json(target))
    }

    const statusMatch = path.match(/^\/api\/organization\/employment-statuses\/([^/]+)$/)
    if (statusMatch && method === "PUT") {
      const target = state.statuses.find(status => status.id === statusMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Employment status not found." }, { status: 404 }))
      const body = parseBody<StatusBody>(init)
      if (state.statuses.some(status => status.id !== target.id && status.code.toUpperCase() === body.code.toUpperCase()))
        return Promise.resolve(Response.json({ message: "An employment status with this code already exists." }, { status: 409 }))
      if (state.statuses.some(status => status.id !== target.id && status.name.toUpperCase() === body.name.toUpperCase()))
        return Promise.resolve(Response.json({ message: "An employment status with this name already exists." }, { status: 409 }))
      Object.assign(target, {
        code: body.code, name: body.name, description: body.description ?? null,
        allowsAccess: body.allowsAccess, isActive: body.isActive, sortOrder: body.sortOrder,
        allowedTransitionIds: body.allowedTransitionIds,
        updatedAtUtc: "2026-01-03T00:00:00Z", rowVersion: `${target.rowVersion}-next`,
      })
      return Promise.resolve(Response.json(target))
    }
    if (statusMatch && method === "DELETE") {
      const target = state.statuses.find(status => status.id === statusMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Employment status not found." }, { status: 404 }))
      if (target.employeeCount > 0)
        return Promise.resolve(Response.json(
          { message: "Employment statuses referenced by employee records cannot be deleted. Deactivate it instead." },
          { status: 409 }))
      state.statuses = state.statuses.filter(status => status.id !== target.id)
      return Promise.resolve(new Response(null, { status: 204 }))
    }

    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { api, state }
}

function start(path = "/organization/employment-classifications") {
  render(<AppProviders>
    <MemoryRouter initialEntries={[path]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

function rowFor(name: string) {
  const row = screen.getByRole("button", { name }).closest("li")
  if (!row) throw new Error(`Row not found for ${name}`)
  return row
}

async function rowAction(label: string, action: string) {
  const visibleAction = screen.queryByRole("menuitem", { name: action })
  if (visibleAction) return visibleAction
  const openMenu = screen.queryByRole("menu")
  if (openMenu) {
    fireEvent.keyDown(openMenu, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
  }
  fireEvent.click(screen.getByRole("button", { name: `More actions for ${label}` }))
  return screen.findByRole("menuitem", { name: action })
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

it("shows employment types and statuses, searches, filters and opens details", async () => {
  store.dispatch(signedIn(session()))
  installBackend()
  start()

  expect(await screen.findByRole("heading", { name: "Employment types", level: 1 })).toBeTruthy()
  expect(await screen.findByRole("button", { name: "Permanent" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Contractual" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Casual" })).toBeTruthy()
  const permanentRow = within(rowFor("Permanent"))
  expect(permanentRow.getByText("Regular open-ended employment.")).toBeTruthy()
  expect(permanentRow.getByText("2 records")).toBeTruthy()
  expect(permanentRow.getByText("1 active")).toBeTruthy()

  const typeSearch = screen.getByRole("searchbox", { name: "Search employment types" })
  fireEvent.change(typeSearch, { target: { value: "fixed-term" } })
  expect(screen.getByRole("button", { name: "Contractual" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Permanent" })).toBeNull()
  fireEvent.change(typeSearch, { target: { value: "absent" } })
  expect(screen.getByText("No matching results.")).toBeTruthy()
  fireEvent.change(typeSearch, { target: { value: "" } })

  fireEvent.change(screen.getByLabelText("Filter employment types by status"), { target: { value: "inactive" } })
  expect(screen.getByRole("button", { name: "Casual" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Permanent" })).toBeNull()
  fireEvent.change(screen.getByLabelText("Filter employment types by status"), { target: { value: "all" } })

  fireEvent.click(screen.getByRole("button", { name: "View details for Permanent" }))
  const typeDialog = within(screen.getByRole("dialog", { name: "Permanent" }))
  expect(typeDialog.getByText("Employment type code PERMANENT")).toBeTruthy()
  expect(typeDialog.getByText("Regular open-ended employment.")).toBeTruthy()
  expect(typeDialog.getByText("1 active of 2 employee records")).toBeTruthy()
  expect(typeDialog.getByRole("button", { name: /Edit employment type/ })).toBeTruthy()
  fireEvent.click(typeDialog.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "Employment statuses" }))
  expect(await screen.findByRole("heading", { name: "Employment statuses", level: 1 })).toBeTruthy()
  expect(await screen.findByRole("button", { name: "Active" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "On Leave" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Resigned" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Inactive" })).toBeTruthy()
  expect(screen.getByRole("heading", { name: "Status directory" })).toBeTruthy()
  expect(screen.getByText("Currently employed and active.")).toBeTruthy()
  expect(screen.getByRole("button", { name: "View details for Active" })).toBeTruthy()

  const statusSearch = screen.getByRole("searchbox", { name: "Search employment statuses" })
  fireEvent.change(statusSearch, { target: { value: "leave" } })
  expect(screen.getByRole("button", { name: "On Leave" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Active" })).toBeNull()
  fireEvent.change(statusSearch, { target: { value: "" } })
  fireEvent.change(statusSearch, { target: { value: "absent" } })
  expect(screen.getByText("No matching results.")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  expect(screen.getByRole("button", { name: "Active" })).toBeTruthy()

  fireEvent.change(screen.getByLabelText("Filter employment statuses by status"), { target: { value: "inactive" } })
  expect(screen.getByRole("button", { name: "Inactive" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Active" })).toBeNull()
  fireEvent.change(screen.getByLabelText("Filter employment statuses by status"), { target: { value: "all" } })

  fireEvent.change(screen.getByLabelText("Filter employment statuses by access"), { target: { value: "access" } })
  expect(screen.getByRole("button", { name: "Active" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "On Leave" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Resigned" })).toBeNull()
  fireEvent.change(screen.getByLabelText("Filter employment statuses by access"), { target: { value: "all" } })

  fireEvent.click(screen.getByRole("button", { name: "View details for Active" }))
  const statusDialog = within(screen.getByRole("dialog", { name: "Active" }))
  expect(statusDialog.getByText("Employment status code ACTIVE")).toBeTruthy()
  expect(statusDialog.getByText("Allows access")).toBeTruthy()
  expect(statusDialog.getByText("ON-LEAVE · On Leave")).toBeTruthy()
  expect(statusDialog.getByText("RESIGNED · Resigned")).toBeTruthy()
  expect(statusDialog.getByText("1 employee record")).toBeTruthy()
  expect(statusDialog.getByRole("button", { name: /Edit employment status/ })).toBeTruthy()
})

it("keeps read-only users from mutating employment classifications", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions: ["employment.read"] })
  start()

  await screen.findByRole("button", { name: "Permanent" })
  expect(screen.queryByRole("button", { name: "New employment type" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Edit Permanent" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Delete Permanent" })).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "View details for Permanent" }))
  const typeDialog = within(screen.getByRole("dialog", { name: "Permanent" }))
  expect(typeDialog.getByRole("status").textContent).toContain("read-only access to employment types")
  expect(typeDialog.queryByRole("button", { name: /Edit employment type/ })).toBeNull()
  fireEvent.click(typeDialog.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "Employment statuses" }))
  await screen.findByRole("button", { name: "Active" })
  expect(screen.queryByRole("button", { name: "New employment status" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Edit Active" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Delete Active" })).toBeNull()
  expect(screen.queryByRole("button", { name: "More actions for Active" })).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "View details for Active" }))
  const statusDialog = within(screen.getByRole("dialog", { name: "Active" }))
  expect(statusDialog.getByRole("status").textContent).toContain("read-only access to employment statuses")
  expect(statusDialog.queryByRole("button", { name: /Edit employment status/ })).toBeNull()
  expect(api.mock.calls.every(([, init]) => (init?.method ?? "GET").toUpperCase() === "GET")).toBe(true)
})

it("validates and manages employment types with concurrency and dependency guards", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByRole("button", { name: "Permanent" })
  fireEvent.click(screen.getByRole("button", { name: "New employment type" }))
  const createDialog = within(screen.getByRole("dialog", { name: "New employment type" }))
  fireEvent.click(createDialog.getByRole("button", { name: "Create employment type" }))
  const errors = (await createDialog.findAllByRole("alert")).map(node => node.textContent)
  expect(errors).toEqual(expect.arrayContaining(["Enter a code.", "Enter a name."]))

  const codeInput = createDialog.getByLabelText(/Type code/)
  fireEvent.change(codeInput, { target: { value: "part-time" } })
  fireEvent.change(createDialog.getByLabelText(/Employment type name/), { target: { value: "Permanent" } })
  fireEvent.click(createDialog.getByRole("button", { name: "Create employment type" }))
  expect(await createDialog.findByText("An employment type with this name already exists.")).toBeTruthy()

  fireEvent.change(createDialog.getByLabelText(/Employment type name/), { target: { value: "Part Time" } })
  fireEvent.change(createDialog.getByLabelText("Description"), { target: { value: "Reduced hours." } })
  fireEvent.change(createDialog.getByLabelText("Sort order"), { target: { value: "7" } })
  fireEvent.click(createDialog.getByRole("button", { name: "Create employment type" }))

  expect(await screen.findByText('Employment type "Part Time" created.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByRole("button", { name: "Part Time" })).toBeTruthy()
  const posts = api.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/api/organization/employment-types") && init?.method === "POST")
  expect(posts).toHaveLength(2)
  expect(JSON.parse(String(posts.at(-1)![1]!.body))).toEqual({
    code: "part-time", name: "Part Time", description: "Reduced hours.",
    isActive: true, sortOrder: 7,
  })

  fireEvent.click(await rowAction("Part Time", "Edit Part Time"))
  const editDialog = within(screen.getByRole("dialog", { name: "Edit employment type" }))
  fireEvent.change(editDialog.getByLabelText(/Employment type name/), { target: { value: "Part Time Staff" } })
  fireEvent.change(editDialog.getByLabelText("Sort order"), { target: { value: "9" } })
  fireEvent.click(editDialog.getByRole("button", { name: "Save employment type" }))
  expect(await screen.findByText("Employment type updated.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByRole("button", { name: "Part Time Staff" })).toBeTruthy()
  const put = api.mock.calls.find(([url, init]) =>
    String(url).match(/\/api\/organization\/employment-types\/[^/]+$/) && init?.method === "PUT")!
  expect(JSON.parse(String(put[1]!.body))).toEqual({
    code: "part-time", name: "Part Time Staff", description: "Reduced hours.",
    isActive: true, sortOrder: 9, rowVersion: "rv-new",
  })

  fireEvent.click(await rowAction("Part Time Staff", "Deactivate Part Time Staff"))
  expect(await screen.findByText('Employment type "Part Time Staff" deactivated.')).toBeTruthy()
  const statusCalls = api.mock.calls.filter(([url]) =>
    String(url).includes("/employment-types/") && String(url).endsWith("/status"))
  expect(JSON.parse(String(statusCalls.at(-1)![1]!.body))).toEqual({ isActive: false, rowVersion: "rv-new-next" })
  fireEvent.click(await rowAction("Part Time Staff", "Activate Part Time Staff"))
  expect(await screen.findByText('Employment type "Part Time Staff" activated.')).toBeTruthy()

  fireEvent.click(await rowAction("Permanent", "Deactivate Permanent"))
  expect(await screen.findByText("Reassign active employees before deactivating this employment type.")).toBeTruthy()

  fireEvent.click(await rowAction("Permanent", "Delete Permanent"))
  const blockedConfirm = within(screen.getByRole("dialog", { name: "Delete employment type" }))
  fireEvent.click(blockedConfirm.getByRole("button", { name: "Delete employment type" }))
  expect(await blockedConfirm.findByText(
    "Employment types referenced by employee records cannot be deleted. Deactivate it instead.")).toBeTruthy()
  fireEvent.click(blockedConfirm.getByRole("button", { name: "Cancel" }))
  expect(screen.queryByRole("dialog")).toBeNull()

  fireEvent.click(await rowAction("Part Time Staff", "Delete Part Time Staff"))
  const deleteDialog = within(screen.getByRole("dialog", { name: "Delete employment type" }))
  fireEvent.click(deleteDialog.getByRole("button", { name: "Delete employment type" }))
  expect(await screen.findByText('Employment type "Part Time Staff" deleted.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(screen.queryByRole("button", { name: "Part Time Staff" })).toBeNull())
})

it("validates and manages employment statuses, transitions and dependency guards", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByRole("button", { name: "Permanent" })
  fireEvent.click(screen.getByRole("button", { name: "Employment statuses" }))
  await screen.findByRole("button", { name: "Active" })

  fireEvent.click(screen.getByRole("button", { name: "New employment status" }))
  const createDialog = within(screen.getByRole("dialog", { name: "New employment status" }))
  fireEvent.click(createDialog.getByRole("button", { name: "Create employment status" }))
  const errors = (await createDialog.findAllByRole("alert")).map(node => node.textContent)
  expect(errors).toEqual(expect.arrayContaining(["Enter a code.", "Enter a name."]))

  fireEvent.change(createDialog.getByLabelText(/Status code/), { target: { value: "sabbatical" } })
  fireEvent.change(createDialog.getByLabelText(/Employment status name/), { target: { value: "Sabbatical" } })
  fireEvent.change(createDialog.getByLabelText("Description"), { target: { value: "Approved leave." } })
  fireEvent.change(createDialog.getByLabelText("Sort order"), { target: { value: "5" } })
  fireEvent.click(createDialog.getByLabelText(/Allows system access/))
  fireEvent.click(createDialog.getByLabelText(/ACTIVE Active/))
  fireEvent.click(createDialog.getByLabelText(/ON-LEAVE On Leave/))
  fireEvent.click(createDialog.getByRole("button", { name: "Create employment status" }))

  expect(await screen.findByText('Employment status "Sabbatical" created.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByRole("button", { name: "Sabbatical" })).toBeTruthy()
  const posts = api.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/api/organization/employment-statuses") && init?.method === "POST")
  expect(JSON.parse(String(posts.at(-1)![1]!.body))).toEqual({
    code: "sabbatical", name: "Sabbatical", description: "Approved leave.",
    allowsAccess: true, isActive: true, sortOrder: 5,
    allowedTransitionIds: ["status-active", "status-onleave"],
  })

  fireEvent.click(screen.getByRole("button", { name: "More actions for Sabbatical" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit Sabbatical" }))
  const editDialog = within(screen.getByRole("dialog", { name: "Edit employment status" }))
  expect(editDialog.queryByLabelText(/SABBATICAL Sabbatical/)).toBeNull()
  fireEvent.click(editDialog.getByLabelText(/ON-LEAVE On Leave/))
  fireEvent.change(editDialog.getByLabelText("Sort order"), { target: { value: "6" } })
  fireEvent.click(editDialog.getByRole("button", { name: "Save employment status" }))
  expect(await screen.findByText("Employment status updated.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  const put = api.mock.calls.find(([url, init]) =>
    String(url).match(/\/api\/organization\/employment-statuses\/[^/]+$/) && init?.method === "PUT")!
  expect(JSON.parse(String(put[1]!.body))).toEqual({
    code: "sabbatical", name: "Sabbatical", description: "Approved leave.",
    allowsAccess: true, isActive: true, sortOrder: 6,
    allowedTransitionIds: ["status-active"], rowVersion: "status-new",
  })

  fireEvent.click(screen.getByRole("button", { name: "More actions for Active" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate Active" }))
  expect(await screen.findByText("Reassign active employees before deactivating this employment status.")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "More actions for Sabbatical" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate Sabbatical" }))
  expect(await screen.findByText('Employment status "Sabbatical" deactivated.')).toBeTruthy()
  const statusCalls = api.mock.calls.filter(([url]) =>
    String(url).includes("/employment-statuses/") && String(url).endsWith("/status"))
  expect(JSON.parse(String(statusCalls.at(-1)![1]!.body))).toEqual({ isActive: false, rowVersion: "status-new-next" })
  fireEvent.click(screen.getByRole("button", { name: "More actions for Sabbatical" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Activate Sabbatical" }))
  expect(await screen.findByText('Employment status "Sabbatical" activated.')).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "More actions for Active" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete Active" }))
  const blockedConfirm = within(screen.getByRole("dialog", { name: "Delete employment status" }))
  fireEvent.click(blockedConfirm.getByRole("button", { name: "Delete employment status" }))
  expect(await blockedConfirm.findByText(
    "Employment statuses referenced by employee records cannot be deleted. Deactivate it instead.")).toBeTruthy()
  fireEvent.click(blockedConfirm.getByRole("button", { name: "Cancel" }))

  fireEvent.click(screen.getByRole("button", { name: "More actions for Sabbatical" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete Sabbatical" }))
  const deleteDialog = within(screen.getByRole("dialog", { name: "Delete employment status" }))
  fireEvent.click(deleteDialog.getByRole("button", { name: "Delete employment status" }))
  expect(await screen.findByText('Employment status "Sabbatical" deleted.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(screen.queryByRole("button", { name: "Sabbatical" })).toBeNull())
})

it("integrates employment reference names into the employee directory and filters form options", async () => {
  store.dispatch(signedIn(session()))
  const { state } = installBackend({ permissions: ["employees.read", "employment.read"] })

  expect(selectableEmploymentTypes(state.types).map(type => type.code)).toEqual(["PERMANENT", "CONTRACTUAL"])
  expect(selectableEmploymentStatuses(state.statuses).map(status => status.code))
    .toEqual(["ACTIVE", "ON-LEAVE", "RESIGNED"])
  expect(selectableEmploymentStatuses(state.statuses, "status-active").map(status => status.code))
    .toEqual(["ACTIVE", "ON-LEAVE", "RESIGNED"])

  start("/organization/employees")
  expect(await screen.findByText("System Administrator")).toBeTruthy()
  const employeeRow = within(screen.getByRole("link", { name: "System Administrator" }).closest("li")!)
  expect(employeeRow.getByText("ADM-1")).toBeTruthy()
  expect(employeeRow.getByText("Permanent")).toBeTruthy()
  expect(employeeRow.getByText("Active")).toBeTruthy()
})

it("blocks the employment classifications page without employment.read", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: [] })
  start()
  expect(await screen.findByRole("alert")).toBeTruthy()
  expect(screen.getByText("You do not have access to this page.")).toBeTruthy()
})
