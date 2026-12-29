import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import ClearanceChecklist from "./ClearanceChecklist"
import ExitInterviewPanel from "./ExitInterviewPanel"
import OffboardingLifecycle from "./OffboardingLifecycle"
import { casesApi, type ExitInterview, type OffboardingCase } from "./case-api"
import { myOffboardingApi } from "./my-offboarding-api"

const access = vi.hoisted(() => ({ permissions: new Set<string>() }))
vi.mock("@/features/auth/hooks/use-account", () => ({
  usePermission: (permission: string) => access.permissions.has(permission),
}))
beforeEach(() => access.permissions.clear())
afterEach(() => vi.restoreAllMocks())

const interview = (overrides: Partial<ExitInterview> = {}): ExitInterview => ({
  id: "interview", interviewDate: null, interviewer: null, reason: null, whatWentWell: "Great team",
  whatCouldImprove: null, suggestions: null, overallRating: 4, managementRating: null, workEnvironmentRating: null,
  comments: null, hrNotes: null, hasHrNotes: false, status: "Draft", submittedByUserId: null, submittedAtUtc: null,
  reviewedByUserId: null, reviewedAtUtc: null, closedByUserId: null, closedAtUtc: null, rowVersion: "iv1",
  ...overrides,
})

const record: OffboardingCase = {
  id: "case", employeeId: "employee", employeeName: "Employee", reasonId: "reason", departmentId: "dept",
  coordinator: "Coordinator", lastWorkingDay: "2026-12-31", effectiveDate: "2027-01-01", targetDate: "2026-12-30",
  source: "Manual", sourceId: null, status: "Open", templateName: "Offboarding", templateRevision: 1,
  openOnboarding: true, rowVersion: "case-version", totalTasks: 3, completedTasks: 0, waivedTasks: 0, overdueTasks: 1,
  history: [], exitInterview: null,
  reviewedByUserId: null, reviewedAtUtc: null, reviewRemarks: null, executionReference: null, executedByUserId: null,
  executedAtUtc: null, executionStartedAtUtc: null, executionAttempts: 0, executionLastError: null, executionDue: false,
  contractsCompleted: false, leaveCompleted: false, schedulingCompleted: false, separationCompleted: false,
  accessCompleted: false, closedByUserId: null, closedAtUtc: null, closureRemarks: null, cancelledAtUtc: null,
  cancelReason: null, finalPay: { status: "Pending", reference: null, notes: null, updatedByUserId: null, updatedAtUtc: null, ready: false },
  obligations: [], openObligations: 0, canClose: false,
  tasks: [
    { id: "ack", order: 1, name: "Acknowledge policy", instructions: "Read and accept.", responsibility: "Employee",
      assigneeId: "employee", assigneeName: "Employee", responsibleDepartmentId: "dept", responsibleDepartmentName: "HR",
      dueDate: "2026-12-30", mandatory: true, verification: "Acknowledgment", category: "EmployeeAcknowledgments",
      status: "Pending", requiresSource: false, sourceReady: false, overdue: false, resolvedByUserId: null,
      resolvedAtUtc: null, remarks: null },
    { id: "manual", order: 2, name: "Return laptop", instructions: null, responsibility: "Employee",
      assigneeId: "employee", assigneeName: "Employee", responsibleDepartmentId: "dept", responsibleDepartmentName: "IT",
      dueDate: "2026-12-29", mandatory: true, verification: "Manual", category: "ItEquipmentAndAccess",
      status: "Pending", requiresSource: false, sourceReady: false, overdue: true, resolvedByUserId: null,
      resolvedAtUtc: null, remarks: null },
    { id: "doc", order: 3, name: "Submit exit form", instructions: null, responsibility: "Employee",
      assigneeId: "employee", assigneeName: "Employee", responsibleDepartmentId: null, responsibleDepartmentName: null,
      dueDate: "2026-12-31", mandatory: true, verification: "DocumentRequirement", category: "HrDocumentation",
      status: "Pending", requiresSource: true, sourceReady: false, overdue: false, resolvedByUserId: null,
      resolvedAtUtc: null, remarks: null },
  ],
}

it("executes a due separation through the lifecycle endpoint with the current row version", async () => {
  const pending = { ...record, status: "PendingExecution", executionDue: true, rowVersion: "pending-version" }
  const executed = { ...pending, status: "Executed", executionDue: false, executedAtUtc: "2026-12-29T00:00:00Z", rowVersion: "executed-version" }
  const execute = vi.spyOn(casesApi, "execute").mockResolvedValue(executed)
  const changed = vi.fn()
  render(<QueryClientProvider client={new QueryClient()}>
    <OffboardingLifecycle record={pending} company="company" manage changed={changed} />
  </QueryClientProvider>)

  fireEvent.click(screen.getByRole("button", { name: "Execute effective separation" }))
  await waitFor(() => expect(execute).toHaveBeenCalledWith("company", "case", "pending-version"))
  await waitFor(() => expect(changed).toHaveBeenCalledWith(executed))
})

it("limits self-service clearance tasks and posts actions to the self endpoint", async () => {
  access.permissions.add("employees.documents.self.read")
  const changed = vi.fn()
  const action = vi.spyOn(myOffboardingApi, "taskAction").mockResolvedValue(record)
  const cases = vi.spyOn(casesApi, "taskAction")
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>
    <ClearanceChecklist record={record} company="company" employeeId="employee" self manage={false} canAct changed={changed} />
  </MemoryRouter></QueryClientProvider>)

  expect(screen.queryByText("Departmental clearance summary")).toBeNull()
  expect(screen.queryByRole("button", { name: "Waive" })).toBeNull()
  expect(screen.queryByRole("button", { name: "Reassign" })).toBeNull()
  expect(screen.getByRole("link", { name: "Open Employee Files" }).getAttribute("href")).toBe("/account#employee-files")

  fireEvent.click(screen.getByRole("button", { name: "Acknowledge" }))
  fireEvent.click(screen.getByRole("button", { name: "Acknowledge task" }))
  await waitFor(() => expect(action).toHaveBeenCalledWith("company", "case", "ack", {
    action: "acknowledge", remarks: null, assignedEmployeeId: null, responsibleDepartmentId: null, rowVersion: "case-version",
  }))
  await waitFor(() => expect(changed).toHaveBeenCalledWith(record))

  fireEvent.click(screen.getByRole("button", { name: "Complete" }))
  fireEvent.click(screen.getByRole("button", { name: "Complete task" }))
  await waitFor(() => expect(action).toHaveBeenCalledWith("company", "case", "manual", {
    action: "complete", remarks: null, assignedEmployeeId: null, responsibleDepartmentId: null, rowVersion: "case-version",
  }))
  expect(cases).not.toHaveBeenCalled()
})

it("lets an employee draft and submit exit feedback without exposing HR notes", async () => {
  const changed = vi.fn()
  const save = vi.spyOn(myOffboardingApi, "saveExitInterview")
    .mockResolvedValueOnce({ ...record, exitInterview: interview({ status: "Draft", rowVersion: "iv1" }) })
    .mockResolvedValueOnce({ ...record, exitInterview: interview({ status: "Submitted", rowVersion: "iv2" }) })
  render(<QueryClientProvider client={new QueryClient()}>
    <ExitInterviewPanel record={record} company="company" self canEdit changed={changed} />
  </QueryClientProvider>)

  expect(screen.queryByLabelText("Restricted HR notes (confidential)")).toBeNull()
  fireEvent.change(screen.getByLabelText("What went well"), { target: { value: "Great team" } })
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company", "case", expect.objectContaining({
    action: "draft", whatWentWell: "Great team", overallRating: null, hrNotes: null, rowVersion: null,
  })))
  await waitFor(() => expect(changed).toHaveBeenCalled())

  fireEvent.change(screen.getByLabelText("Overall rating"), { target: { value: "4" } })
  fireEvent.click(screen.getByRole("button", { name: "Submit feedback" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company", "case", expect.objectContaining({
    action: "submit", whatWentWell: "Great team", overallRating: 4, hrNotes: null, rowVersion: "iv1",
  })))
})

it("keeps restricted HR notes unavailable without confidential access and records submitted feedback", async () => {
  const changed = vi.fn()
  const submittedRecord = {
    ...record, exitInterview: interview({ status: "Submitted", hrNotes: null, hasHrNotes: true, rowVersion: "iv2" }),
  }
  const save = vi.spyOn(casesApi, "exitInterview").mockResolvedValue({
    ...record, exitInterview: interview({ status: "Submitted", hasHrNotes: false, rowVersion: "iv3" }),
  })
  render(<QueryClientProvider client={new QueryClient()}>
    <ExitInterviewPanel record={submittedRecord} company="company" canEdit changed={changed} />
  </QueryClientProvider>)

  expect(screen.queryByLabelText("Restricted HR notes (confidential)")).toBeNull()
  expect(screen.getByText("Restricted HR notes are recorded and visible only to authorized HR staff.")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("What could improve"), { target: { value: "Clearer handover" } })
  fireEvent.click(screen.getByRole("button", { name: "Update record" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company", "case", expect.objectContaining({
    action: "record", whatCouldImprove: "Clearer handover", hrNotes: null, rowVersion: "iv2",
  })))
})

it("preserves confidential HR notes and follows review then close actions", async () => {
  access.permissions.add("offboarding.confidential")
  const changed = vi.fn()
  const submittedRecord = {
    ...record, exitInterview: interview({ status: "Submitted", hrNotes: "Keep private", hasHrNotes: true, rowVersion: "iv2" }),
  }
  const save = vi.spyOn(casesApi, "exitInterview")
    .mockResolvedValueOnce({ ...record, exitInterview: interview({
      status: "Reviewed", hrNotes: "Keep private", hasHrNotes: true, rowVersion: "iv3",
    }) })
    .mockResolvedValueOnce({ ...record, exitInterview: interview({
      status: "Closed", hrNotes: "Keep private", hasHrNotes: true, rowVersion: "iv4",
    }) })
  render(<QueryClientProvider client={new QueryClient()}>
    <ExitInterviewPanel record={submittedRecord} company="company" canEdit changed={changed} />
  </QueryClientProvider>)

  expect((screen.getByLabelText("Restricted HR notes (confidential)") as HTMLTextAreaElement).value).toBe("Keep private")
  fireEvent.click(screen.getByRole("button", { name: "Review exit interview" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company", "case", expect.objectContaining({
    action: "review", hrNotes: "Keep private", rowVersion: "iv2",
  })))
  await waitFor(() => expect(screen.getByRole("button", { name: "Close exit interview" })).toBeTruthy())
  fireEvent.click(screen.getByRole("button", { name: "Close exit interview" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company", "case", expect.objectContaining({
    action: "close", hrNotes: "Keep private", rowVersion: "iv3",
  })))
})
