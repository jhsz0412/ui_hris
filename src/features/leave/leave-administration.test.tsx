import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { companyContext } from "@/services/company-context"
import LeaveAdministrationPage from "./LeaveAdministrationPage"
import { leaveAdministrationApi, type Application } from "./leave-application-api"

afterEach(() => { companyContext.select(null); vi.restoreAllMocks() })

it("scopes HR cancellation to the selected write company and requires a reason", async () => {
  companyContext.select("company-a")
  const application: Application = { id: "app", employeeId: "employee", leaveTypeId: "annual", leaveTypeName: "Annual leave",
    startDate: "2027-01-04", endDate: "2027-01-04", totalDays: 1, status: "Approved" }
  const item = { application, employeeName: "Jamie Smith", employeeNumber: "E01" }
  vi.spyOn(leaveAdministrationApi, "list").mockResolvedValue([item])
  vi.spyOn(leaveAdministrationApi, "options").mockResolvedValue({ employees: [], leaveTypes: [] })
  vi.spyOn(leaveAdministrationApi, "details").mockResolvedValue({ item, history: [], privateDetails: null, days: [],
    rowVersion: "version", canCancel: true })
  const cancel = vi.spyOn(leaveAdministrationApi, "cancel").mockResolvedValue()
  render(<QueryClientProvider client={new QueryClient()}><LeaveAdministrationPage /></QueryClientProvider>)
  fireEvent.click(await screen.findByRole("button", { name: "Details" }))
  fireEvent.click(await screen.findByRole("button", { name: "Cancel approved leave" }))
  const confirm = screen.getByRole<HTMLButtonElement>("button", { name: "Confirm cancellation" })
  expect(confirm.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText(/Cancellation reason/), { target: { value: " Employee withdrew request " } })
  fireEvent.click(confirm)
  await waitFor(() => expect(cancel).toHaveBeenCalledWith("company-a", "app", "version", "Employee withdrew request"))
  expect(screen.queryByRole("region", { name: "Attachments" })).toBeNull()
  act(() => companyContext.select("company-b"))
  expect(screen.queryByRole("dialog")).toBeNull()
})
