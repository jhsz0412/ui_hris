import { pickSearchOption } from "@/test/searchable-select"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { companyContext } from "@/services/company-context"
import LeaveBalanceAdminPage from "./LeaveBalanceAdminPage"
import MyLeaveBalancesPage from "./MyLeaveBalancesPage"
import { balanceApi } from "./leave-balance-api"

afterEach(() => { companyContext.select(null); vi.restoreAllMocks() })

it("keeps the opening grant key on retry and closes the editor on company switch", async () => {
  companyContext.select("company-a")
  vi.spyOn(balanceApi, "options").mockResolvedValue({
    employees: [{ id: "employee", name: "Jamie Smith", employeeNumber: "E01" }],
    leaveTypes: [{ id: "annual", name: "Annual Leave", requiresBalance: true }],
    periods: [{ id: "period", leaveTypeId: "annual", leaveTypeName: "Annual Leave", name: "2027",
      startDate: "2027-01-01", endDate: "2027-12-31" }],
  })
  vi.spyOn(balanceApi, "list").mockResolvedValue([])
  const change = vi.spyOn(balanceApi, "change").mockRejectedValue(new Error("Connection interrupted"))
  render(<QueryClientProvider client={new QueryClient()}><LeaveBalanceAdminPage /></QueryClientProvider>)
  fireEvent.click(await screen.findByRole("button", { name: "Opening grant" }))
  await pickSearchOption(screen.getByLabelText("Employee"), /Jamie Smith/)
  await pickSearchOption(screen.getByLabelText("Leave type"), "Annual Leave")
  await pickSearchOption(screen.getByLabelText("Leave period"), /2027/)
  fireEvent.change(screen.getByLabelText("Days"), { target: { value: "3.5" } })
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Opening entitlement" } })
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }))
  await screen.findByText("Connection interrupted")
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }))
  await waitFor(() => expect(change).toHaveBeenCalledTimes(2))
  expect(change).toHaveBeenCalledWith("company-a", "grants", expect.objectContaining({ days: 3.5, employeeId: "employee" }))
  expect(change.mock.calls[0][2].idempotencyKey).toBe(change.mock.calls[1][2].idempotencyKey)
  act(() => companyContext.select("company-b"))
  expect(screen.queryByRole("dialog")).toBeNull()
})

it("clears previous-company balances while the next company's read is pending", async () => {
  companyContext.select("company-a")
  const balance = {
    employeeId: "employment-a", employeeName: "Jamie", employeeNumber: "A01", leaveTypeId: "type-a", leaveTypeName: "Company A vacation",
    leavePeriodId: "period-a", leavePeriodName: "January", periodStartDate: "2027-01-01", periodEndDate: "2027-01-31",
    grantedDays: 3, adjustedDays: 0, reservedDays: 0, consumedDays: 0, availableDays: 3,
  }
  let resolveNext: (rows: typeof balance[]) => void = () => undefined
  const next = new Promise<typeof balance[]>(resolve => { resolveNext = resolve })
  vi.spyOn(balanceApi, "mine").mockImplementation(company => company === "company-a" ? Promise.resolve([balance]) : next)
  render(<QueryClientProvider client={new QueryClient()}><MyLeaveBalancesPage /></QueryClientProvider>)
  await screen.findByText("Company A vacation")
  act(() => companyContext.select("company-b"))
  await screen.findByRole("status")
  expect(screen.queryByText("Company A vacation")).toBeNull()
  resolveNext([{ ...balance, employeeId: "employment-b", leavePeriodId: "period-b", leaveTypeName: "Company B vacation" }])
  await screen.findByText("Company B vacation")
})
