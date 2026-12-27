import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { companyContext } from "@/services/company-context"
import LeaveBalanceAdminPage from "./LeaveBalanceAdminPage"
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
  fireEvent.change(screen.getByLabelText("Employee"), { target: { value: "employee" } })
  fireEvent.change(screen.getByLabelText("Leave type"), { target: { value: "annual" } })
  fireEvent.change(screen.getByLabelText("Leave period"), { target: { value: "period" } })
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
