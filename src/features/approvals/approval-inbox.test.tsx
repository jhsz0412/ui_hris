import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { companyContext } from "@/services/company-context"
import { HttpError } from "@/services/http"
import MyApprovalInboxPage from "./MyApprovalInboxPage"
import { inboxApi, type InboxRequest, type InboxTask } from "./inbox-api"

vi.mock("@/features/organization/companies/company-api", () => ({
  useCompanies: () => ({ data: [{ id: "a", displayName: "Company A" }, { id: "b", displayName: "Company B" }] }),
}))

const date = "2026-12-27T12:00:00Z"
const row: InboxTask = {
  id: "task", companyId: "b", requestId: "request", applicationTypeName: "Overtime", workflowName: "Overtime review",
  workflowVersion: 2, levelNumber: 1, levelName: "Review", status: 2, submittedAtUtc: date, decisionAtUtc: null,
}
const request: InboxRequest = {
  applicationTypeName: "Overtime", workflowName: row.workflowName, sourceRecordId: "source-record",
  applicant: { id: "applicant", code: "E01", name: "Alex Santos" },
  approvers: [{ id: "approver", code: "E02", name: "Cruz Reyes" }],
  progress: {
    request: { requestId: "request", workflowRevisionId: "revision", workflowVersion: 2, status: 1 },
    submittedAtUtc: date, completedAtUtc: null, approvalMode: 1, isBlocked: false,
    levels: [{ levelNumber: 1, name: "Review", completionRule: 1, status: 2, isBlocked: false,
      tasks: [{ taskId: "task", approverEmployeeId: "approver", status: 2, isUnavailable: false }] }],
  },
  canDecide: true,
  myTasks: [{ id: "task", status: 2, comment: null, decisionAtUtc: null }],
  timeline: [{ id: "event", eventType: "RequestSubmitted", occurredAtUtc: date, levelNumber: null }],
}

function start() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  render(<QueryClientProvider client={client}><MyApprovalInboxPage /></QueryClientProvider>)
}

afterEach(() => {
  vi.restoreAllMocks()
  companyContext.select(null)
})

it("reads request progress and audit, requires the write company, and confirms a rejection reason", async () => {
  companyContext.selectMany(["a", "b"])
  companyContext.selectWriteCompany("a")
  const list = vi.spyOn(inboxApi, "list").mockImplementation(async history =>
    ({ items: history ? [{ ...row, status: 4, decisionAtUtc: date }] : [row], hasMore: false }))
  const details = vi.spyOn(inboxApi, "details").mockResolvedValue(request)
  const decide = vi.spyOn(inboxApi, "decide").mockResolvedValue({})
  start()
  const open = () => screen.findByRole("button", { name: "View details for Overtime review" })
  fireEvent.click(await open())
  expect(await screen.findByText("Request submitted")).toBeTruthy()
  expect(screen.getByText("Alex Santos · E01")).toBeTruthy()
  expect(screen.getByText(/Choose this task’s company/)).toBeTruthy()
  expect(screen.queryByRole("button", { name: "Reject Review" })).toBeNull()
  expect(details).toHaveBeenCalledWith("b", "request", expect.any(AbortSignal))

  act(() => companyContext.selectWriteCompany("b"))
  expect(screen.queryByRole("dialog")).toBeNull()
  fireEvent.click(await open())
  fireEvent.click(await screen.findByRole("button", { name: "Reject Review" }))
  const dialog = within(screen.getByRole("dialog", { name: "Reject approval request" }))
  fireEvent.change(dialog.getByRole("textbox", { name: "Rejection reason" }), { target: { value: " " } })
  fireEvent.click(dialog.getByRole("button", { name: "Confirm rejection" }))
  expect(await dialog.findByRole("alert")).toBeTruthy()
  expect(decide).not.toHaveBeenCalled()
  fireEvent.change(dialog.getByRole("textbox", { name: "Rejection reason" }), { target: { value: "Incorrect total" } })
  fireEvent.click(dialog.getByRole("button", { name: "Confirm rejection" }))
  await waitFor(() => expect(decide).toHaveBeenCalledWith("b", "request", "task", 2, "Incorrect total"))
  await screen.findByRole("dialog", { name: "Overtime review" })
  fireEvent.click(screen.getByRole("button", { name: "Close" }))
  fireEvent.click(screen.getByRole("button", { name: "History" }))
  expect(await screen.findByText("Rejected")).toBeTruthy()
  expect(list).toHaveBeenCalledWith(true, 0, 25, expect.any(AbortSignal))
})

it("shows an empty inbox and a distinct forbidden state after changing scope", async () => {
  companyContext.select("a")
  vi.spyOn(inboxApi, "list").mockResolvedValueOnce({ items: [], hasMore: false })
    .mockRejectedValue(new HttpError("Forbidden", 403))
  start()
  expect(await screen.findByText("No pending approval tasks")).toBeTruthy()
  act(() => companyContext.select("b"))
  expect(await screen.findByText(/do not have approval inbox access/)).toBeTruthy()
  expect(screen.queryByText("No pending approval tasks")).toBeNull()
})
