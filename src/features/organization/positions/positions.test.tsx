import { openSearchableSelect, pickSearchOption } from "@/test/searchable-select"
import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch } from "@/test/company-fetch"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import "./pages/PositionsPage"
import type { Department } from "@/features/organization/departments/schemas/department-schema"
import type { DepartmentPosition } from "@/features/organization/positions/schemas/department-position-schema"
import type { Position } from "@/features/organization/positions/schemas/position-schema"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const managePermissions = ["positions.read", "positions.manage", "departments.read"]
const readPermissions = ["positions.read"]

const seededPositions: Position[] = [
  {
    id: "pos-hr", code: "HR-OFFICER", title: "HR Officer", description: "Handles people operations.",
    jobLevel: "Level 2", jobClassification: "Administrative", isActive: true,
    activeAssignmentCount: 2, departmentAssignmentCount: 2, activeEmployeeCount: 1, employeeCount: 2,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "hr-pos-rv",
  },
  {
    id: "pos-mgr", code: "MANAGER", title: "Manager", description: "Leads teams.",
    jobLevel: "Managerial", jobClassification: "Leadership", isActive: true,
    activeAssignmentCount: 1, departmentAssignmentCount: 1, activeEmployeeCount: 1, employeeCount: 1,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "mgr-rv",
  },
  {
    id: "pos-legacy", code: "LEGACY", title: "Legacy Operator", description: null,
    jobLevel: "Level 1", jobClassification: "Technical", isActive: false,
    activeAssignmentCount: 0, departmentAssignmentCount: 0, activeEmployeeCount: 0, employeeCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "legacy-rv",
  },
]

const seededDepartments: Department[] = [
  {
    id: "dept-hr", code: "HR", name: "Human Resources", description: "People operations.",
    parentDepartmentId: null, parentDepartmentName: null, departmentHeadEmployeeId: null, departmentHeadName: null,
    isActive: true, sortOrder: 1, employeeCount: 2, childDepartmentCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "dept-hr-rv",
  },
  {
    id: "dept-admin", code: "ADMIN", name: "Administration", description: "Facilities.",
    parentDepartmentId: null, parentDepartmentName: null, departmentHeadEmployeeId: null, departmentHeadName: null,
    isActive: true, sortOrder: 2, employeeCount: 1, childDepartmentCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "dept-admin-rv",
  },
]

const seededAssignments: DepartmentPosition[] = [
  {
    id: "asg-1", departmentId: "dept-hr", departmentCode: "HR", departmentName: "Human Resources",
    positionId: "pos-hr", positionCode: "HR-OFFICER", positionTitle: "HR Officer",
    authorizedHeadcount: 2, isActive: true, activeEmployeeCount: 1, totalEmployeeCount: 2,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "asg-rv",
  },
  {
    id: "asg-2", departmentId: "dept-admin", departmentCode: "ADMIN", departmentName: "Administration",
    positionId: "pos-mgr", positionCode: "MANAGER", positionTitle: "Manager",
    authorizedHeadcount: null, isActive: false, activeEmployeeCount: 0, totalEmployeeCount: 0,
    createdAtUtc: "2026-01-01T00:00:00Z", updatedAtUtc: null, rowVersion: "asg2-rv",
  },
]

type PositionBody = {
  code: string
  title: string
  description?: string | null
  jobLevel?: string | null
  jobClassification?: string | null
  isActive: boolean
  rowVersion?: string
}

type AssignmentBody = {
  departmentId: string
  positionId: string
  authorizedHeadcount?: number | null
  isActive: boolean
  rowVersion?: string
}

function installBackend(config: { permissions?: string[] } = {}) {
  const state = {
    positions: seededPositions.map(position => ({ ...position })),
    departments: seededDepartments.map(department => ({ ...department })),
    assignments: seededAssignments.map(assignment => ({ ...assignment })),
  }
  const parseBody = <T,>(init?: RequestInit) => JSON.parse(String(init?.body ?? "{}")) as T

  const describePosition = (position: Position): Position => ({ ...position })

  const describeAssignment = (assignment: DepartmentPosition): DepartmentPosition => {
    const department = state.departments.find(item => item.id === assignment.departmentId)
    const position = state.positions.find(item => item.id === assignment.positionId)
    return {
      ...assignment,
      departmentCode: department?.code ?? assignment.departmentCode,
      departmentName: department?.name ?? assignment.departmentName,
      positionCode: position?.code ?? assignment.positionCode,
      positionTitle: position?.title ?? assignment.positionTitle,
    }
  }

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
      return Promise.resolve(Response.json(state.departments))

    if (path === "/api/organization/positions" && method === "GET")
      return Promise.resolve(Response.json(state.positions.map(describePosition)))

    if (path === "/api/organization/positions" && method === "POST") {
      const body = parseBody<PositionBody>(init)
      if (state.positions.some(position => position.code.toUpperCase() === body.code.toUpperCase()))
        return Promise.resolve(Response.json({ message: "A position with this code already exists." }, { status: 409 }))
      if (state.positions.some(position => position.title.toUpperCase() === body.title.toUpperCase()))
        return Promise.resolve(Response.json({ message: "A position with this title already exists." }, { status: 409 }))
      const created: Position = {
        id: crypto.randomUUID(), code: body.code, title: body.title, description: body.description ?? null,
        jobLevel: body.jobLevel ?? null, jobClassification: body.jobClassification ?? null, isActive: body.isActive,
        activeAssignmentCount: 0, departmentAssignmentCount: 0, activeEmployeeCount: 0, employeeCount: 0,
        createdAtUtc: "2026-01-02T00:00:00Z", updatedAtUtc: null, rowVersion: "rv-new",
      }
      state.positions.push(created)
      return Promise.resolve(Response.json(describePosition(created)))
    }

    const positionStatusMatch = path.match(/^\/api\/organization\/positions\/([^/]+)\/status$/)
    if (positionStatusMatch && method === "PUT") {
      const target = state.positions.find(position => position.id === positionStatusMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Position not found." }, { status: 404 }))
      const body = parseBody<{ isActive: boolean; rowVersion: string }>(init)
      if (!body.isActive && state.assignments.some(assignment => assignment.positionId === target.id && assignment.isActive))
        return Promise.resolve(Response.json(
          { message: "Deactivate or remove active department-position assignments before deactivating this position." },
          { status: 409 }))
      target.isActive = body.isActive
      target.rowVersion = `${target.rowVersion}-next`
      return Promise.resolve(Response.json(describePosition(target)))
    }

    const positionMatch = path.match(/^\/api\/organization\/positions\/([^/]+)$/)
    if (positionMatch && method === "PUT") {
      const target = state.positions.find(position => position.id === positionMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Position not found." }, { status: 404 }))
      const body = parseBody<PositionBody>(init)
      Object.assign(target, {
        code: body.code, title: body.title, description: body.description ?? null,
        jobLevel: body.jobLevel ?? null, jobClassification: body.jobClassification ?? null,
        isActive: body.isActive, updatedAtUtc: "2026-01-03T00:00:00Z", rowVersion: `${target.rowVersion}-next`,
      })
      return Promise.resolve(Response.json(describePosition(target)))
    }
    if (positionMatch && method === "DELETE") {
      const target = state.positions.find(position => position.id === positionMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Position not found." }, { status: 404 }))
      if (state.assignments.some(assignment => assignment.positionId === target.id))
        return Promise.resolve(Response.json(
          { message: "Remove or delete department-position assignments before deleting this position." }, { status: 409 }))
      if (target.employeeCount > 0)
        return Promise.resolve(Response.json(
          { message: "Positions held by employee records cannot be deleted. Deactivate it instead." }, { status: 409 }))
      state.positions = state.positions.filter(position => position.id !== target.id)
      return Promise.resolve(new Response(null, { status: 204 }))
    }

    if (path === "/api/organization/department-positions" && method === "GET")
      return Promise.resolve(Response.json(state.assignments.map(describeAssignment)))

    if (path === "/api/organization/department-positions" && method === "POST") {
      const body = parseBody<AssignmentBody>(init)
      const department = state.departments.find(item => item.id === body.departmentId)
      const position = state.positions.find(item => item.id === body.positionId)
      if (!department) return Promise.resolve(Response.json({ message: "Invalid department." }, { status: 400 }))
      if (!position) return Promise.resolve(Response.json({ message: "Invalid position." }, { status: 400 }))
      if (state.assignments.some(assignment =>
        assignment.departmentId === body.departmentId && assignment.positionId === body.positionId))
        return Promise.resolve(Response.json(
          { message: "This position is already assigned to this department." }, { status: 409 }))
      if (!department.isActive) return Promise.resolve(Response.json({ message: "Department must be active." }, { status: 400 }))
      if (!position.isActive) return Promise.resolve(Response.json({ message: "Position must be active." }, { status: 400 }))
      const created: DepartmentPosition = {
        id: crypto.randomUUID(), departmentId: department.id, departmentCode: department.code,
        departmentName: department.name, positionId: position.id, positionCode: position.code, positionTitle: position.title,
        authorizedHeadcount: body.authorizedHeadcount ?? null, isActive: body.isActive,
        activeEmployeeCount: 0, totalEmployeeCount: 0,
        createdAtUtc: "2026-01-02T00:00:00Z", updatedAtUtc: null, rowVersion: "asg-new",
      }
      state.assignments.push(created)
      return Promise.resolve(Response.json(describeAssignment(created)))
    }

    const assignmentStatusMatch = path.match(/^\/api\/organization\/department-positions\/([^/]+)\/status$/)
    if (assignmentStatusMatch && method === "PUT") {
      const target = state.assignments.find(assignment => assignment.id === assignmentStatusMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Assignment not found." }, { status: 404 }))
      const body = parseBody<{ isActive: boolean; rowVersion: string }>(init)
      if (!body.isActive && target.activeEmployeeCount > 0)
        return Promise.resolve(Response.json(
          { message: "Reassign active employees before deactivating this department-position assignment." },
          { status: 409 }))
      target.isActive = body.isActive
      target.rowVersion = `${target.rowVersion}-next`
      return Promise.resolve(Response.json(describeAssignment(target)))
    }

    const assignmentMatch = path.match(/^\/api\/organization\/department-positions\/([^/]+)$/)
    if (assignmentMatch && method === "PUT") {
      const target = state.assignments.find(assignment => assignment.id === assignmentMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Assignment not found." }, { status: 404 }))
      const body = parseBody<AssignmentBody>(init)
      const pairChanged = target.departmentId !== body.departmentId || target.positionId !== body.positionId
      if (pairChanged && target.totalEmployeeCount > 0)
        return Promise.resolve(Response.json(
          { message: "Department-position assignments with employee records cannot be changed. Deactivate it and create a new assignment." },
          { status: 409 }))
      Object.assign(target, {
        departmentId: body.departmentId, positionId: body.positionId,
        authorizedHeadcount: body.authorizedHeadcount ?? null, isActive: body.isActive,
        updatedAtUtc: "2026-01-03T00:00:00Z", rowVersion: `${target.rowVersion}-next`,
      })
      return Promise.resolve(Response.json(describeAssignment(target)))
    }
    if (assignmentMatch && method === "DELETE") {
      const target = state.assignments.find(assignment => assignment.id === assignmentMatch[1])
      if (!target) return Promise.resolve(Response.json({ message: "Assignment not found." }, { status: 404 }))
      if (target.totalEmployeeCount > 0)
        return Promise.resolve(Response.json(
          { message: "Department-position assignments with employee records cannot be deleted. Deactivate it instead." },
          { status: 409 }))
      state.assignments = state.assignments.filter(assignment => assignment.id !== target.id)
      return Promise.resolve(new Response(null, { status: 204 }))
    }

    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { api, state }
}

function directoryValue(name: string, label: string) {
  const row = within(screen.getByRole("button", { name }).closest("li")!)
  return row.getByText(label).parentElement?.textContent?.replace(label, "")
}

function start() {
  render(<AppProviders>
    <MemoryRouter initialEntries={["/organization/positions"]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

it("shows positions, searches and filters by status, level and classification, and opens details", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  expect(await screen.findByRole("heading", { name: "Positions", level: 1 })).toBeTruthy()
  expect(await screen.findByRole("button", { name: "HR Officer" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Manager" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Legacy Operator" })).toBeTruthy()
  expect(directoryValue("HR Officer", "Active assignments")).toBe("2")
  expect(directoryValue("HR Officer", "Active employees")).toBe("1")

  // Department assignments are loaded lazily when their tab is opened.
  expect(api.mock.calls.some(([url]) => String(url).includes("/department-positions"))).toBe(false)

  const search = screen.getByRole("searchbox", { name: "Search positions" })
  fireEvent.change(search, { target: { value: "people operations" } })
  expect(screen.getByRole("button", { name: "HR Officer" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Manager" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Legacy Operator" })).toBeNull()

  fireEvent.change(search, { target: { value: "absent" } })
  expect(screen.getByText("No matching results.")).toBeTruthy()
  fireEvent.change(search, { target: { value: "" } })

  fireEvent.change(screen.getByLabelText("Filter positions by status"), { target: { value: "inactive" } })
  expect(screen.getByRole("button", { name: "Legacy Operator" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "HR Officer" })).toBeNull()
  fireEvent.change(screen.getByLabelText("Filter positions by status"), { target: { value: "all" } })

  await pickSearchOption(screen.getByLabelText("Filter by job level"), "Managerial")
  expect(screen.getByRole("button", { name: "Manager" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "HR Officer" })).toBeNull()
  await pickSearchOption(screen.getByLabelText("Filter by job level"), "All job levels")

  await pickSearchOption(screen.getByLabelText("Filter by job classification"), "Technical")
  expect(screen.getByRole("button", { name: "Legacy Operator" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Manager" })).toBeNull()
  await pickSearchOption(screen.getByLabelText("Filter by job classification"), "All classifications")

  fireEvent.click(screen.getByRole("button", { name: "View details for HR Officer" }))
  const dialog = within(screen.getByRole("dialog", { name: "HR Officer" }))
  expect(dialog.getByText("Position code HR-OFFICER")).toBeTruthy()
  expect(dialog.getByText("Handles people operations.")).toBeTruthy()
  expect(dialog.getAllByText("Level 2").length).toBeGreaterThan(0)
  expect(dialog.getAllByText("Administrative").length).toBeGreaterThan(0)
  expect(dialog.getByText("2 active of 2 total")).toBeTruthy()
  expect(dialog.getByText("1 active of 2 employee records")).toBeTruthy()
  expect(dialog.getByRole("button", { name: /Edit position/ })).toBeTruthy()
})

it("keeps read-only users from mutating positions and department assignments", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions: readPermissions })
  start()

  await screen.findByRole("button", { name: "HR Officer" })
  expect(screen.queryByRole("button", { name: "New position" })).toBeNull()
  expect(screen.queryByRole("button", { name: /More actions for/ })).toBeNull()
  expect(screen.queryByRole("menuitem", { name: "Edit HR Officer" })).toBeNull()
  expect(screen.queryByRole("menuitem", { name: "Delete HR Officer" })).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "View details for HR Officer" }))
  const positionDialog = within(screen.getByRole("dialog", { name: "HR Officer" }))
  expect(positionDialog.getByRole("status").textContent).toContain("read-only access to positions")
  expect(positionDialog.queryByRole("button", { name: /Edit position/ })).toBeNull()
  fireEvent.click(positionDialog.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "Department assignments" }))
  expect(await screen.findByRole("heading", { name: "Department assignments", level: 1 })).toBeTruthy()
  await screen.findByRole("button", { name: "HR Officer" })
  expect(screen.queryByRole("button", { name: "New assignment" })).toBeNull()
  expect(screen.queryByRole("button", { name: /More actions for/ })).toBeNull()
  expect(screen.queryByRole("menuitem", { name: /Edit HR Officer in Human Resources/ })).toBeNull()
  expect(screen.queryByRole("menuitem", { name: /Delete HR Officer in Human Resources/ })).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "View details for HR Officer in Human Resources" }))
  const assignmentDialog = within(screen.getByRole("dialog", { name: "HR Officer · Human Resources" }))
  expect(assignmentDialog.getByRole("status").textContent).toContain("read-only access to department assignments")
  expect(assignmentDialog.queryByRole("button", { name: /Edit assignment/ })).toBeNull()
  // The departments list is only needed for mutations, so read-only users never request it.
  expect(api.mock.calls.some(([url]) => String(url).endsWith("/api/organization/departments"))).toBe(false)
})

it("validates a new position, shows duplicate errors, and refreshes after creation", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByRole("button", { name: "HR Officer" })
  fireEvent.click(screen.getByRole("button", { name: "New position" }))
  const dialog = within(screen.getByRole("dialog", { name: "New position" }))

  fireEvent.click(dialog.getByRole("button", { name: "Create position" }))
  const errors = (await dialog.findAllByRole("alert")).map(node => node.textContent)
  expect(errors).toEqual(expect.arrayContaining(["Enter a position code.", "Enter a position title."]))

  const codeInput = dialog.getByLabelText(/Position code/)
  fireEvent.change(codeInput, { target: { value: "hr-officer" } })
  fireEvent.change(dialog.getByLabelText(/Job title/), { target: { value: "HR Officer" } })
  fireEvent.click(dialog.getByRole("button", { name: "Create position" }))
  expect(await dialog.findByText("A position with this code already exists.")).toBeTruthy()
  expect(screen.getByRole("dialog", { name: "New position" })).toBeTruthy()

  fireEvent.change(codeInput, { target: { value: "IT-SUPPORT" } })
  fireEvent.change(dialog.getByLabelText(/Job title/), { target: { value: "IT Support Specialist" } })
  fireEvent.change(dialog.getByLabelText("Description"), { target: { value: "Handles desktop support." } })
  fireEvent.change(dialog.getByLabelText("Job level"), { target: { value: "Level 2" } })
  fireEvent.change(dialog.getByLabelText("Job classification"), { target: { value: "Technical" } })
  fireEvent.click(dialog.getByRole("button", { name: "Create position" }))

  expect(await screen.findByText('Position "IT Support Specialist" created.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByRole("button", { name: "IT Support Specialist" })).toBeTruthy()
  const posts = api.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/api/organization/positions") && init?.method === "POST")
  expect(posts).toHaveLength(2)
  expect(JSON.parse(String(posts.at(-1)![1]!.body))).toEqual({
    code: "IT-SUPPORT",
    title: "IT Support Specialist",
    description: "Handles desktop support.",
    jobLevel: "Level 2",
    jobClassification: "Technical",
    isActive: true,
  })
})

it("edits, toggles status, and guards deletion of positions", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByRole("button", { name: "HR Officer" })

  // A position with active department assignments cannot be deactivated.
  fireEvent.click(screen.getByRole("button", { name: "More actions for HR Officer" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate HR Officer" }))
  expect(await screen.findByText(
    "Deactivate or remove active department-position assignments before deactivating this position.")).toBeTruthy()

  // Create an unreferenced position so status changes and deletion can succeed.
  fireEvent.click(screen.getByRole("button", { name: "New position" }))
  const createDialog = within(screen.getByRole("dialog", { name: "New position" }))
  fireEvent.change(createDialog.getByLabelText(/Position code/), { target: { value: "IT-SUPPORT" } })
  fireEvent.change(createDialog.getByLabelText(/Job title/), { target: { value: "IT Support" } })
  fireEvent.click(createDialog.getByRole("button", { name: "Create position" }))
  await screen.findByRole("button", { name: "IT Support" })

  fireEvent.click(screen.getByRole("button", { name: "More actions for IT Support" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate IT Support" }))
  expect(await screen.findByText('Position "IT Support" deactivated.')).toBeTruthy()
  const statusCalls = api.mock.calls.filter(([url]) => String(url).includes("/positions/") && String(url).endsWith("/status"))
  expect(JSON.parse(String(statusCalls.at(-1)![1]!.body))).toEqual({ isActive: false, rowVersion: "rv-new" })
  fireEvent.click(screen.getByRole("button", { name: "More actions for IT Support" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Activate IT Support" }))
  expect(await screen.findByText('Position "IT Support" activated.')).toBeTruthy()

  // Edit details and submit the optimistic-concurrency rowVersion.
  fireEvent.click(screen.getByRole("button", { name: "More actions for IT Support" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit IT Support" }))
  const editDialog = within(screen.getByRole("dialog", { name: "Edit position" }))
  expect((editDialog.getByLabelText(/Position code/) as HTMLInputElement).value).toBe("IT-SUPPORT")
  fireEvent.change(editDialog.getByLabelText(/Job title/), { target: { value: "IT Support Lead" } })
  fireEvent.change(editDialog.getByLabelText("Job level"), { target: { value: "Level 3" } })
  fireEvent.click(editDialog.getByRole("button", { name: "Save position" }))

  expect(await screen.findByText("Position updated.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByRole("button", { name: "IT Support Lead" })).toBeTruthy()
  const put = api.mock.calls.find(([url, init]) =>
    String(url).includes("/api/organization/positions/") && !String(url).endsWith("/status") && init?.method === "PUT")!
  const updatedId = String(put[0]).split("/").pop()
  expect(JSON.parse(String(put[1]!.body))).toEqual({
    code: "IT-SUPPORT",
    title: "IT Support Lead",
    description: null,
    jobLevel: "Level 3",
    jobClassification: null,
    isActive: true,
    rowVersion: "rv-new-next-next",
  })
  expect(updatedId).toBeTruthy()

  // Deletion failures stay visible in the confirmation dialog.
  fireEvent.click(screen.getByRole("button", { name: "More actions for HR Officer" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete HR Officer" }))
  const blockedConfirm = within(screen.getByRole("dialog", { name: "Delete position" }))
  fireEvent.click(blockedConfirm.getByRole("button", { name: "Delete position" }))
  expect(await blockedConfirm.findByText(
    "Remove or delete department-position assignments before deleting this position.")).toBeTruthy()
  fireEvent.click(blockedConfirm.getByRole("button", { name: "Cancel" }))
  expect(screen.queryByRole("dialog")).toBeNull()

  // Unreferenced positions can be deleted.
  fireEvent.click(screen.getByRole("button", { name: "More actions for IT Support Lead" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete IT Support Lead" }))
  const confirm = within(screen.getByRole("dialog", { name: "Delete position" }))
  fireEvent.click(confirm.getByRole("button", { name: "Delete position" }))
  expect(await screen.findByText('Position "IT Support Lead" deleted.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(screen.queryByRole("button", { name: "IT Support Lead" })).toBeNull())
})

it("manages department assignments with lazy loading, filters, headcount validation, locking and dependency guards", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()

  await screen.findByRole("button", { name: "HR Officer" })
  fireEvent.click(screen.getByRole("button", { name: "Department assignments" }))

  expect(await screen.findByRole("heading", { name: "Department assignments", level: 1 })).toBeTruthy()
  expect(await screen.findByRole("button", { name: "HR Officer" })).toBeTruthy()
  expect(screen.getByRole("button", { name: "Manager" })).toBeTruthy()
  expect(directoryValue("HR Officer", "Authorized headcount")).toBe("2")
  expect(directoryValue("HR Officer", "Active employees")).toBe("1")
  expect(directoryValue("Manager", "Authorized headcount")).toBe("Not set")
  expect(directoryValue("Manager", "Active employees")).toBe("0")
  expect(api.mock.calls.filter(([url]) => String(url).endsWith("/api/organization/department-positions"))).toHaveLength(1)

  // Search and filters.
  const search = screen.getByRole("searchbox", { name: "Search department assignments" })
  fireEvent.change(search, { target: { value: "administr" } })
  expect(screen.getByRole("button", { name: "Manager" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "HR Officer" })).toBeNull()
  fireEvent.change(search, { target: { value: "absent" } })
  expect(screen.getByText("No matching results.")).toBeTruthy()
  fireEvent.change(search, { target: { value: "" } })

  fireEvent.change(screen.getByLabelText("Filter assignments by status"), { target: { value: "inactive" } })
  expect(screen.getByRole("button", { name: "Manager" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "HR Officer" })).toBeNull()
  fireEvent.change(screen.getByLabelText("Filter assignments by status"), { target: { value: "all" } })

  await pickSearchOption(screen.getByLabelText("Filter assignments by department"), /Human Resources/)
  expect(screen.getByRole("button", { name: "HR Officer" })).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Manager" })).toBeNull()
  await pickSearchOption(screen.getByLabelText("Filter assignments by department"), "All departments")

  // Details dialog.
  fireEvent.click(screen.getByRole("button", { name: "View details for HR Officer in Human Resources" }))
  const details = within(screen.getByRole("dialog", { name: "HR Officer · Human Resources" }))
  const detailValue = (label: string) => details.getByText(label).nextElementSibling?.textContent
  expect(detailValue("Authorized headcount")).toBe("2")
  expect(detailValue("Active employees")).toBe("1")
  expect(detailValue("Employee records")).toBe("2")
  fireEvent.click(details.getByRole("button", { name: "Close" }))

  // Create: validation, duplicate pair, then success with optional headcount.
  fireEvent.click(screen.getByRole("button", { name: "New assignment" }))
  const createDialog = within(screen.getByRole("dialog", { name: "New department assignment" }))
  const departmentSelect = await createDialog.findByLabelText(/^Department/) as HTMLInputElement
  const positionSelect = createDialog.getByLabelText(/^Position/) as HTMLInputElement

  fireEvent.click(createDialog.getByRole("button", { name: "Create assignment" }))
  const errors = (await createDialog.findAllByRole("alert")).map(node => node.textContent)
  expect(errors).toEqual(expect.arrayContaining(["Select a department.", "Select a position."]))

  await pickSearchOption(departmentSelect, /Administration/)
  const positionOptions = await openSearchableSelect(positionSelect)
  expect(positionOptions.queryByRole("option", { name: /Legacy Operator/ })).toBeNull()
  await pickSearchOption(positionSelect, /Manager/)
  fireEvent.change(createDialog.getByLabelText("Authorized headcount"), { target: { value: "-1" } })
  fireEvent.click(createDialog.getByRole("button", { name: "Create assignment" }))
  expect(await createDialog.findByText("Enter a whole number from 0 to 100000, or leave blank.")).toBeTruthy()

  fireEvent.change(createDialog.getByLabelText("Authorized headcount"), { target: { value: "3" } })
  fireEvent.click(createDialog.getByRole("button", { name: "Create assignment" }))
  expect(await createDialog.findByText("This position is already assigned to this department.")).toBeTruthy()

  await pickSearchOption(departmentSelect, /Human Resources/)
  fireEvent.click(createDialog.getByRole("button", { name: "Create assignment" }))
  expect(await screen.findByText('Position "Manager" assigned to Human Resources.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  fireEvent.click(await screen.findByRole("button", { name: "More actions for Manager in Human Resources" }))
  expect(await screen.findByRole("menuitem", { name: "Edit Manager in Human Resources" })).toBeTruthy()
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" })
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
  const assignmentPosts = api.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/api/organization/department-positions") && init?.method === "POST")
  expect(JSON.parse(String(assignmentPosts.at(-1)![1]!.body))).toEqual({
    departmentId: "dept-hr",
    positionId: "pos-mgr",
    authorizedHeadcount: 3,
    isActive: true,
  })

  // Edit: department and position are locked when employees reference the assignment.
  fireEvent.click(screen.getByRole("button", { name: "More actions for HR Officer in Human Resources" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit HR Officer in Human Resources" }))
  const editDialog = within(screen.getByRole("dialog", { name: "Edit department assignment" }))
  const editDepartment = await editDialog.findByLabelText(/^Department/) as HTMLInputElement
  const editPosition = editDialog.getByLabelText(/^Position/) as HTMLInputElement
  expect(editDepartment.disabled).toBe(true)
  expect(editPosition.disabled).toBe(true)
  expect((editDialog.getByLabelText("Authorized headcount") as HTMLInputElement).value).toBe("2")
  fireEvent.change(editDialog.getByLabelText("Authorized headcount"), { target: { value: "5" } })
  fireEvent.click(editDialog.getByRole("button", { name: "Save assignment" }))

  expect(await screen.findByText("Department assignment updated.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(directoryValue("HR Officer", "Authorized headcount")).toBe("5"))
  expect(directoryValue("HR Officer", "Active employees")).toBe("1")
  const assignmentPut = api.mock.calls.find(([url, init]) =>
    String(url).includes("/api/organization/department-positions/") && !String(url).endsWith("/status") &&
    init?.method === "PUT")!
  expect(JSON.parse(String(assignmentPut[1]!.body))).toEqual({
    departmentId: "dept-hr",
    positionId: "pos-hr",
    authorizedHeadcount: 5,
    isActive: true,
    rowVersion: "asg-rv",
  })

  // Status: active employees block deactivation; unreferenced assignments can toggle both ways.
  fireEvent.click(screen.getByRole("button", { name: "More actions for HR Officer in Human Resources" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate HR Officer in Human Resources" }))
  expect(await screen.findByText(
    "Reassign active employees before deactivating this department-position assignment.")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "More actions for Manager in Administration" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Activate Manager in Administration" }))
  expect(await screen.findByText('Assignment "Manager" in Administration activated.')).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "More actions for Manager in Administration" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Deactivate Manager in Administration" }))
  expect(await screen.findByText('Assignment "Manager" in Administration deactivated.')).toBeTruthy()
  const statusCalls = api.mock.calls.filter(([url]) => String(url).includes("/department-positions/") &&
    String(url).endsWith("/status"))
  expect(JSON.parse(String(statusCalls.at(-1)![1]!.body))).toEqual({ isActive: false, rowVersion: "asg2-rv-next" })

  // Delete guards and deletion of an unreferenced assignment.
  fireEvent.click(screen.getByRole("button", { name: "More actions for HR Officer in Human Resources" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete HR Officer in Human Resources" }))
  const blockedConfirm = within(screen.getByRole("dialog", { name: "Delete department assignment" }))
  fireEvent.click(blockedConfirm.getByRole("button", { name: "Delete assignment" }))
  expect(await blockedConfirm.findByText(
    "Department-position assignments with employee records cannot be deleted. Deactivate it instead.")).toBeTruthy()
  fireEvent.click(blockedConfirm.getByRole("button", { name: "Cancel" }))
  expect(screen.queryByRole("dialog")).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: "More actions for Manager in Administration" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete Manager in Administration" }))
  const confirm = within(screen.getByRole("dialog", { name: "Delete department assignment" }))
  fireEvent.click(confirm.getByRole("button", { name: "Delete assignment" }))
  expect(await screen.findByText('Assignment "Manager" in Administration deleted.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(screen.queryByRole("button", { name: "More actions for Manager in Administration" })).toBeNull())
})
