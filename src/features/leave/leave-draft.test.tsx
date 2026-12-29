import { pickSearchOption } from "@/test/searchable-select"
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import LeaveDraftForm from "./LeaveDraftForm"
import { applicationsApi } from "./leave-application-api"

afterEach(() => vi.restoreAllMocks())

it("calculates from the server and submits an explicit half-day draft", async () => {
  vi.spyOn(applicationsApi, "preview").mockResolvedValue({ periodId: "period", periodName: "January", totalDays: 1,
    requiresAttachment: false, days: [{ date: "2027-01-04", portion: 1, days: 1, calendarTimeZoneId: "Asia/Manila",
      coveredIntervals: [{ start: "2027-01-04T22:00:00+08:00", end: "2027-01-05T06:00:00+08:00" }] }] })
  const save = vi.spyOn(applicationsApi, "save").mockRejectedValue(new Error("Draft saved response lost"))
  render(<LeaveDraftForm company="company" options={{ employeeId: "employee", employees: [], localToday: "2027-01-04",
    leaveTypes: [{ id: "personal", name: "Personal Leave", requiresBalance: false, requiresAttachment: false }] }}
    onClose={vi.fn()} onSaved={vi.fn()} />)
  await pickSearchOption(screen.getByLabelText(/Leave type/), "Personal Leave")
  fireEvent.click(screen.getByRole("button", { name: "Calculate" }))
  await screen.findByText("1 day in January")
  expect(screen.getByText("2027-01-05 06:00:00+08:00")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("2027-01-04"), { target: { value: "3" } })
  fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "Appointment" } })
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }))
  await screen.findByText("Draft saved response lost")
  expect(save).toHaveBeenCalledWith("company", expect.objectContaining({ employeeId: "employee", reason: "Appointment",
    days: [{ date: "2027-01-04", portion: 3 }] }), undefined)
})
