import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { RequestEditor } from "./OvertimeRequestDialog"
import { myOvertimeApi, overtimeApi, type OvertimePlan } from "./overtime-api"

afterEach(() => vi.restoreAllMocks())

it("previews dated segments and sends the employee, local interval, break, and attachment reference", async () => {
  vi.spyOn(overtimeApi, "employeeOptions").mockResolvedValue([{ id: "employee", name: "Employee", number: "E-1" }])
  vi.spyOn(overtimeApi, "evidence").mockResolvedValue([{ documentId: "doc", versionId: "revision", name: "Work order" }])
  const plan: OvertimePlan = {
    employment: { employeeId: "employee", name: "Employee", employeeNumber: "E-1" },
    timeZone: "Asia/Manila", policyName: "Operations", policyRules: null, unpaidBreakMinutes: 10, requestedMinutes: 110,
    preferCto: false, window: { start: "2027-02-01T23:00:00+08:00", end: "2027-02-02T01:00:00+08:00" },
    segments: [
      { date: "2027-02-01", start: "2027-02-01T23:00:00+08:00", end: "2027-02-02T00:00:00+08:00", minutes: 55, classification: 1 },
      { date: "2027-02-02", start: "2027-02-02T00:00:00+08:00", end: "2027-02-02T01:00:00+08:00", minutes: 55, classification: 1 },
    ], schedule: [],
  }
  const preview = vi.spyOn(overtimeApi, "preview").mockResolvedValue({ plan, issues: [], canAuthorizeException: false })
  const save = vi.spyOn(overtimeApi, "saveDraft").mockResolvedValue({
    id: "request", workDate: "2027-02-01", state: 0, version: 1, plan, reason: "Work order",
    exceptionReason: null, exceptions: [], evidence: [{ documentId: "doc", versionId: "revision" }], history: [],
    reviewTarget: null, reviewReason: null, approvalRequestId: null, authorization: null, allowsPartialApproval: false,
  })
  const saved = vi.fn(async () => {})
  render(<QueryClientProvider client={new QueryClient()}><RequestEditor company="company" onSaved={saved} /></QueryClientProvider>)
  await screen.findByRole("option", { name: "Employee · E-1" })
  fireEvent.change(screen.getByLabelText("Employment"), { target: { value: "employee" } })
  fireEvent.change(screen.getByLabelText("Target work date"), { target: { value: "2027-02-01" } })
  fireEvent.change(screen.getByLabelText("From (company local time)"), { target: { value: "2027-02-01T23:00" } })
  fireEvent.change(screen.getByLabelText("To (company local time)"), { target: { value: "2027-02-02T01:00" } })
  fireEvent.change(screen.getByLabelText("Unpaid break (minutes)"), { target: { value: "10" } })
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Work order" } })
  fireEvent.click(await screen.findByLabelText("Work order"))
  fireEvent.click(screen.getByRole("button", { name: "Preview overtime" }))
  expect(await screen.findByText("110 requested minutes")).toBeTruthy()
  expect(screen.getByText("2027-02-02 · Working day · 55 minutes")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company", expect.any(String), expect.objectContaining({
    draft: expect.objectContaining({ employeeId: "employee", workDate: "2027-02-01", start: "2027-02-01T23:00",
      end: "2027-02-02T01:00", unpaidBreakMinutes: 10, evidence: [{ documentId: "doc", versionId: "revision" }] }),
  })))
  expect(preview).toHaveBeenCalledTimes(1)
})

it("uses only the signed-in employment and self-service context when filing from My Overtime", async () => {
  const options = vi.spyOn(myOvertimeApi, "employeeOptions").mockResolvedValue([{ id: "own", name: "My Employment", number: "OWN-1" }])
  const context = vi.spyOn(myOvertimeApi, "context").mockResolvedValue({ workDate: "2027-02-01", timeZone: "Asia/Manila",
    policyName: "Company policy", allowsCto: false, schedule: [],
  })
  const evidence = vi.spyOn(myOvertimeApi, "evidence").mockResolvedValue([])
  render(<QueryClientProvider client={new QueryClient()}><RequestEditor company="company" self onSaved={async () => {}} /></QueryClientProvider>)
  expect(await screen.findByText("My Employment")).toBeTruthy()
  expect(screen.queryByRole("combobox", { name: "Employment" })).toBeNull()
  fireEvent.change(screen.getByLabelText("Target work date"), { target: { value: "2027-02-01" } })
  expect(await screen.findByText("Company policy · Asia/Manila")).toBeTruthy()
  expect(options).toHaveBeenCalledWith("company", expect.any(AbortSignal))
  expect(context).toHaveBeenCalledWith("company", "2027-02-01", expect.any(AbortSignal))
  expect(evidence).toHaveBeenCalledWith("company", "own", expect.any(AbortSignal))
})
