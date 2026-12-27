import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch } from "@/test/company-fetch"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import type { Department } from "@/features/organization/departments/schemas/department-schema"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const managePermissions = ["departments.read", "departments.manage"]
const readPermissions = ["departments.read"]

const seededDepartments: Department[] = [
  {
    id: "dept-hr", code: "HR", name: "Human Resources", description: "People operations.",
    parentDepartmentId: null, parentDepartmentName: null,
    departmentHeadEmployeeId: "emp-1", departmentHeadName: "Alex Santos",
    isActive: true, sortOrder: 1, employeeCount: 2, childDepartmentCount: 1,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "hr-rv",
  },
  {
    id: "dept-recruit", code: "REC", name: "Recruitment", description: "Hiring.",
    parentDepartmentId: "dept-hr", parentDepartmentName: "Human Resources",
    departmentHeadEmployeeId: null, departmentHeadName: null,
    isActive: true, sortOrder: 1, employeeCount: 0, childDepartmentCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "rec-rv",
  },
  {
    id: "dept-admin", code: "ADMIN", name: "Administration", description: "Facilities.",
    parentDepartmentId: null, parentDepartmentName: null,
    departmentHeadEmployeeId: null, departmentHeadName: null,
    isActive: false, sortOrder: 2, employeeCount: 0, childDepartmentCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "adm-rv",
  },
]

type DepartmentBody = {
  code: string
  name: string
  description?: string | null
  parentDepartmentId?: string | null
  departmentHeadEmployeeId?: string | null
  isActive: boolean
  sortOrder: number
  rowVersion?: string
}

function installBackend(config: { permissions?: string[] } = {}) {
  const state = { departments: seededDepartments.map(department => ({ ...department })) }
  let failedDelete = false
  const parseBody = <T,>(init?: RequestInit) => JSON.parse(String(init?.body ?? "{}")) as T

  const describe = (department: Department): Department => ({
    ...department,
    parentDepartmentName: state.departments.find(parent => parent.id === department.parentDepartmentId)?.name ?? null,
    childDepartmentCount: state.departments.filter(child => child.parentDepartmentId === department.id).length,
  })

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

    if (path === "/api/organization/departments" && method === "GET")
      return Promise.resolve(Response.json(state.departments.map(describe)))

    if (path === "/api/organization/departments" && method === "POST") {
      const body = parseBody<DepartmentBody>(init)
      if (state.departments.some(department => department.code.toUpperCase() === body.code.toUpperCase()))
        return Promise.resolve(Response.json({ message: "A department with this code already exists." }, { status: 409 }))
      const created: Department = {
        id: crypto.randomUUID(), code: body.code, name: body.name, description: body.description ?? null,
        parentDepartmentId: body.parentDepartmentId ?? null, parentDepartmentName: null,
        departmentHeadEmployeeId: body.departmentHeadEmployeeId ?? null, departmentHeadName: null,
        isActive: body.isActive, sortOrder: body.sortOrder, employeeCount: 0, childDepartmentCount: 0,
        createdAtUtc: "2026-01-02T00:00:00Z", updatedAtUtc: null, rowVersion: "rv-new",
      }
      state.departments.push(created)
      return Promise.resolve(Response.json(describe(created)))
    }

    const statusMatch = path.match(/^\/api\/organization\/departments\/([^/]+)\/status$/)
    if (statusMatch && method === "PUT") {
      const target = state.departments.find(department => department.id === statusMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Department not found." }, { status: 404 }))
      const body = parseBody<{ isActive: boolean; rowVersion: string }>(init)
      if (!body.isActive && state.departments.some(child => child.parentDepartmentId === target.id && child.isActive))
        return Promise.resolve(Response.json(
          { message: "Deactivate or move active child departments first." }, { status: 409 }))
      target.isActive = body.isActive
      target.rowVersion = `${target.rowVersion}-next`
      return Promise.resolve(Response.json(describe(target)))
    }

    const idMatch = path.match(/^\/api\/organization\/departments\/([^/]+)$/)
    if (idMatch && method === "PUT") {
      const target = state.departments.find(department => department.id === idMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Department not found." }, { status: 404 }))
      const body = parseBody<DepartmentBody>(init)
      Object.assign(target, {
        code: body.code, name: body.name, description: body.description ?? null,
        parentDepartmentId: body.parentDepartmentId ?? null,
        departmentHeadEmployeeId: body.departmentHeadEmployeeId ?? null,
        isActive: body.isActive, sortOrder: body.sortOrder,
        updatedAtUtc: "2026-01-03T00:00:00Z", rowVersion: `${target.rowVersion}-next`,
      })
      return Promise.resolve(Response.json(describe(target)))
    }

    if (idMatch && method === "DELETE") {
      if (!failedDelete) {
        failedDelete = true
        return Promise.resolve(Response.json(
          { message: "Departments with employee records cannot be deleted. Deactivate it instead." }, { status: 409 }))
      }
      state.departments = state.departments.filter(department => department.id !== idMatch[1])
      return Promise.resolve(new Response(null, { status: 204 }))
    }

    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { api, state }
}

function start() {
  render(<AppProviders>
    <MemoryRouter initialEntries={["/organization/departments"]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

it("shows the hierarchy, searches with ancestor context, filters status, and switches views", async () => {
  store.dispatch(signedIn(session()))
  installBackend()
  start()

  expect(await screen.findByRole("heading", { name: "Departments", level: 1 })).toBeTruthy()
  expect(await screen.findByRole("button", { name: "Human Resources" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Recruitment" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Administration" })).toBeTruthy()
  expect(screen.getByText("Alex Santos")).toBeTruthy()

  // Collapsing hides children until expanded again.
  fireEvent.click(screen.getByRole("button", { name: "Collapse Human Resources" }))
  expect(screen.queryByRole("button", { name: "Recruitment" })).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "Expand Human Resources" }))
  expect(screen.getByRole("button", { name: "Recruitment" })).toBeTruthy()

  // Matching a child keeps its parent visible for hierarchy context.
  fireEvent.change(screen.getByRole("searchbox", { name: "Search departments" }), { target: { value: "recruit" } })
  expect(screen.getByRole("button", { name: "Recruitment" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Human Resources" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Administration" })).toBeNull()

  fireEvent.change(screen.getByRole("searchbox", { name: "Search departments" }), { target: { value: "absent" } })
  expect(screen.getByText("No matching results.")).toBeTruthy()
  expect(screen.getByText("0 of 3 shown")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
  expect((screen.getByRole("searchbox", { name: "Search departments" }) as HTMLInputElement).value).toBe("")
  fireEvent.change(screen.getByLabelText("Filter by status"), { target: { value: "inactive" } })
  expect(screen.getByRole("button", { name: "Administration" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Human Resources" })).toBeNull()

  fireEvent.change(screen.getByLabelText("Filter by status"), { target: { value: "all" } })
  fireEvent.click(screen.getByRole("button", { name: "List" }))
  expect(screen.getByText(/Parent: Human Resources/)).toBeTruthy()
  expect(screen.getByRole("button", { name: "Hierarchy" }).getAttribute("aria-pressed")).toBe("false")

  fireEvent.click(screen.getByRole("button", { name: "View details for Human Resources" }))
  const dialog = within(screen.getByRole("dialog", { name: "Human Resources" }))
  expect(dialog.getByText("People operations.")).toBeTruthy()
  expect(dialog.getByText("Alex Santos")).toBeTruthy()
  expect(dialog.getByText("2 active employees")).toBeTruthy()
  expect(dialog.getByRole("button", { name: /Edit department/ })).toBeTruthy()
})

it("keeps read-only users from mutating departments", async () => {
  store.dispatch(signedIn(session()))
  installBackend({ permissions: readPermissions })
  start()

  await screen.findByRole("button", { name: "Human Resources" })
  expect(screen.queryByRole("button", { name: "New department" })).toBeNull()
  expect(screen.queryByRole("button", { name: /More actions for/ })).toBeNull()
  expect(screen.queryByRole("menuitem", { name: "Edit Human Resources" })).toBeNull()
  expect(screen.queryByRole("menuitem", { name: "Delete Human Resources" })).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "View details for Human Resources" }))
  const dialog = within(screen.getByRole("dialog", { name: "Human Resources" }))
  expect(dialog.getByRole("status").textContent).toContain("read-only access")
  expect(dialog.queryByRole("button", { name: /Edit department/ })).toBeNull()
})

it("validates a new department, shows duplicate errors, and refreshes after creation", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByRole("button", { name: "Human Resources" })
  fireEvent.click(screen.getByRole("button", { name: "New department" }))
  const dialog = within(screen.getByRole("dialog", { name: "New department" }))

  fireEvent.click(dialog.getByRole("button", { name: "Create department" }))
  const errors = (await dialog.findAllByRole("alert")).map(node => node.textContent)
  expect(errors).toEqual(expect.arrayContaining(["Enter a department code.", "Enter a department name."]))

  const codeInput = dialog.getByLabelText(/Department code/)
  fireEvent.change(codeInput, { target: { value: "hr" } })
  fireEvent.change(dialog.getByLabelText(/Department name/), { target: { value: "Information Technology" } })
  fireEvent.click(dialog.getByRole("button", { name: "Create department" }))
  expect(await dialog.findByText("A department with this code already exists.")).toBeTruthy()
  expect(screen.getByRole("dialog", { name: "New department" })).toBeTruthy()

  fireEvent.change(codeInput, { target: { value: "IT" } })
  fireEvent.change(dialog.getByLabelText("Description"), { target: { value: "Builds and runs systems." } })
  fireEvent.change(dialog.getByLabelText("Sort order"), { target: { value: "3" } })
  fireEvent.click(dialog.getByRole("button", { name: "Create department" }))

  expect(await screen.findByText('Department "Information Technology" created.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByRole("button", { name: "Information Technology" })).toBeTruthy()
  const posts = api.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/api/organization/departments") && init?.method === "POST")
  expect(posts).toHaveLength(2)
  expect(JSON.parse(String(posts.at(-1)![1]!.body))).toEqual({
    code: "IT",
    name: "Information Technology",
    description: "Builds and runs systems.",
    parentDepartmentId: null,
    departmentHeadEmployeeId: null,
    isActive: true,
    sortOrder: 3,
  })
})

it("enforces status dependencies, edits details, and guards deletion", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByRole("button", { name: "Human Resources" })

  // Active child blocks deactivation; the API message is surfaced.
  fireEvent.click(screen.getByRole("button", { name: "More actions for Human Resources" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate Human Resources" }))
  expect(await screen.findByText("Deactivate or move active child departments first.")).toBeTruthy()

  // A leaf department can be deactivated.
  fireEvent.click(screen.getByRole("button", { name: "More actions for Recruitment" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate Recruitment" }))
  expect(await screen.findByText('Department "Recruitment" deactivated.')).toBeTruthy()
  const statusCalls = api.mock.calls.filter(([url]) => String(url).includes("/status"))
  expect(JSON.parse(String(statusCalls.at(-1)![1]!.body))).toEqual({ isActive: false, rowVersion: "rec-rv" })
  fireEvent.click(screen.getByRole("button", { name: "More actions for Recruitment" }))
  expect(await screen.findByRole("menuitem", { name: "Activate Recruitment" })).toBeTruthy()
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" })
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())

  // Edit details and submit the optimistic-concurrency rowVersion.
  fireEvent.click(screen.getByRole("button", { name: "More actions for Human Resources" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit Human Resources" }))
  const editDialog = within(screen.getByRole("dialog", { name: "Edit department" }))
  expect((editDialog.getByLabelText(/Department code/) as HTMLInputElement).value).toBe("HR")
  fireEvent.change(editDialog.getByLabelText(/Department name/), { target: { value: "People Operations" } })
  fireEvent.change(editDialog.getByLabelText("Sort order"), { target: { value: "5" } })
  fireEvent.click(editDialog.getByRole("button", { name: "Save department" }))

  expect(await screen.findByText("Department updated.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByRole("button", { name: "People Operations" })).toBeTruthy()
  const put = api.mock.calls.find(([url, init]) =>
    String(url).endsWith("/api/organization/departments/dept-hr") && init?.method === "PUT")!
  expect(JSON.parse(String(put[1]!.body))).toEqual({
    code: "HR",
    name: "People Operations",
    description: "People operations.",
    parentDepartmentId: null,
    departmentHeadEmployeeId: "emp-1",
    isActive: true,
    sortOrder: 5,
    rowVersion: "hr-rv",
  })

  // Deletion failures stay visible in the confirmation dialog; a retry can succeed.
  fireEvent.click(screen.getByRole("button", { name: "More actions for Administration" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete Administration" }))
  const confirm = within(screen.getByRole("dialog", { name: "Delete department" }))
  fireEvent.click(confirm.getByRole("button", { name: "Delete department" }))
  expect(await confirm.findByText("Departments with employee records cannot be deleted. Deactivate it instead.")).toBeTruthy()
  expect(screen.getByRole("dialog", { name: "Delete department" })).toBeTruthy()

  fireEvent.click(confirm.getByRole("button", { name: "Delete department" }))
  expect(await screen.findByText('Department "Administration" deleted.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(screen.queryByRole("button", { name: "Administration" })).toBeNull())
})
