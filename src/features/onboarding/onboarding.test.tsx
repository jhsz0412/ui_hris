import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { expect, it, vi } from "vitest"
import Checklist from "./Checklist"
import CompletionActions from "./CompletionActions"
import { onboardingApi, type OnboardingRecord } from "./onboarding-api"

vi.mock("@/features/auth/hooks/use-account", () => ({
  usePermission: (permission: string) => permission === "employees.documents.self.read",
}))

const record: OnboardingRecord = {
  id: "record", employeeId: "employee", employeeName: "Employee", coordinatorName: "Coordinator",
  startDate: "2026-12-01", targetDate: "2026-12-31", templateName: "Onboarding", templateRevision: 1,
  offerId: null, status: "InProgress", rowVersion: "test-version", totalTasks: 3, completedTasks: 0, waivedTasks: 0,
  overdueTasks: 1, completedAtUtc: null, completedByUserId: null, history: [],
  tasks: [
    { id: "policy", name: "Acknowledge policy", assignedEmployeeId: "employee", assigneeName: null,
      responsibility: "Employee", dueDate: "2026-12-30", status: "Pending", mandatory: true, verification: "Acknowledgment",
      sourceReady: false, overdue: false, dueSoon: true, instructions: "Read the safety policy.", remarks: null,
      resolvedByUserId: null, resolvedAtUtc: null },
    { id: "doc", name: "Submit employee document", assignedEmployeeId: "employee", assigneeName: null,
      responsibility: "Employee", dueDate: "2026-12-25", status: "Pending", mandatory: true, verification: "DocumentRequirement",
      sourceReady: false, overdue: true, dueSoon: false, instructions: null, remarks: null,
      resolvedByUserId: null, resolvedAtUtc: null },
    { id: "hr", name: "Prepare workplace", assignedEmployeeId: "employee", assigneeName: null,
      responsibility: "Coordinator", dueDate: "2026-12-31", status: "Pending", mandatory: true, verification: "Manual",
      sourceReady: false, overdue: false, dueSoon: false, instructions: null, remarks: null,
      resolvedByUserId: null, resolvedAtUtc: null },
  ],
}

it("limits self-service actions, links Employee Files, and posts explicit acknowledgment", async () => {
  const changed = vi.fn()
  const action = vi.spyOn(onboardingApi, "taskAction").mockResolvedValue(record)
  const client = new QueryClient()
  render(<QueryClientProvider client={client}><MemoryRouter>
    <Checklist record={record} company="company" employeeId="employee" self manage={false} canAct changed={changed} />
  </MemoryRouter></QueryClientProvider>)

  expect(screen.getByText("Due soon")).toBeTruthy()
  expect(screen.getByText("Overdue", { selector: "p" })).toBeTruthy()
  expect(screen.getByRole("link", { name: "Open Employee Files" }).getAttribute("href")).toBe("/account#employee-files")
  expect(screen.queryByRole("button", { name: "Complete" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Waive" })).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "Acknowledge" }))
  fireEvent.click(screen.getByRole("button", { name: "Acknowledge task" }))
  await waitFor(() => expect(action).toHaveBeenCalledWith("company", "record", "policy",
    { action: "acknowledge", remarks: "", assignedEmployeeId: "employee", rowVersion: "test-version" }, true))
  await waitFor(() => expect(changed).toHaveBeenCalledWith(record))
  action.mockRestore()
})

it("surfaces mandatory completion errors from the authoritative API", async () => {
  const transition = vi.spyOn(onboardingApi, "transition").mockRejectedValue(new Error("Resolve required tasks before completing."))
  const changed = vi.fn()
  render(<QueryClientProvider client={new QueryClient()}>
    <CompletionActions company="company" record={record} changed={changed} />
  </QueryClientProvider>)
  fireEvent.click(screen.getByRole("button", { name: "Complete onboarding" }))
  fireEvent.click(screen.getByRole("button", { name: "Confirm completion" }))
  expect(await screen.findByText("Resolve required tasks before completing.")).toBeTruthy()
  expect(changed).not.toHaveBeenCalled()
  transition.mockRestore()
})
