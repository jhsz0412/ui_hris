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

it("previews overnight hourly leave for an hourly-only policy", async () => {
  const date = "2027-01-04"
  const preview = vi.spyOn(applicationsApi, "preview")
    .mockResolvedValueOnce({ periodId: "period", periodName: "January", totalDays: 1, requiresAttachment: false,
      selectionGuide: true, days: [{ date, portion: 1, days: 1 }] })
    .mockResolvedValueOnce({ periodId: "period", periodName: "January", totalDays: 0.25, requiresAttachment: false,
      availableDays: 3, days: [{ date, portion: 5, days: 0.25, coveredMinutes: 120 }] })
  render(<LeaveDraftForm company="company" options={{ employeeId: "employee", employees: [], localToday: date,
    leaveTypes: [{ id: "hourly", name: "Hourly Leave", requiresBalance: true, requiresAttachment: false,
      allowFullDay: false, allowHalfDay: false, allowHourly: true }] }} onClose={vi.fn()} onSaved={vi.fn()} />)
  await pickSearchOption(screen.getByLabelText(/Leave type/), "Hourly Leave")
  fireEvent.click(screen.getByRole("button", { name: "Calculate" }))
  const start = await screen.findByLabelText("Hourly start")
  fireEvent.change(start, { target: { value: "2027-01-04T23:00" } })
  fireEvent.change(screen.getByLabelText("Hourly end"), { target: { value: "2027-01-05T01:00" } })
  fireEvent.click(screen.getByRole("button", { name: "Calculate" }))
  expect(await screen.findByText("3 days available for these dates")).toBeTruthy()
  expect(preview).toHaveBeenLastCalledWith("company", expect.objectContaining({
    days: [{ date, portion: 5, startsAtLocal: "2027-01-04T23:00", endsAtLocal: "2027-01-05T01:00" }],
  }))
})
