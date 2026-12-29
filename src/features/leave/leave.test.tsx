import { pickSearchOption } from "@/test/searchable-select"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { DeleteHolidayDialog, HolidayFormDialog, WorkweekForm } from "./LeaveCalendarPage"
import { LeavePreviewDialog, LeaveTypeFormDialog } from "./LeaveTypesPage"
import { leaveApi, type LeaveHoliday, type LeavePolicyOptions, type LeavePreviewResult, type LeaveType, type LeaveWorkweek } from "./leave-api"

const options: LeavePolicyOptions = {
  localToday: "2026-12-28",
  timeZoneId: "Asia/Manila",
  employmentTypes: [
    { id: "type-permanent", code: "PERMANENT", name: "Permanent", isActive: true },
    { id: "type-contract", code: "CONTRACTUAL", name: "Contractual", isActive: true },
  ],
}

const leaveType: LeaveType = {
  id: "leave-1", code: "VAC", name: "Vacation Leave", description: "Annual vacation", isPaid: true,
  requiresBalance: true, requiresAttachment: false, minimumNoticeDays: 2, maximumDaysPerRequest: 5,
  defaultEligible: true, isActive: true, eligibility: [], rowVersion: "rv1",
}

const workweek: LeaveWorkweek = {
  monday: true, tuesday: true, wednesday: true, thursday: true, friday: true, saturday: false, sunday: false,
  rowVersion: "rv1",
}

const holiday: LeaveHoliday = { id: "holiday-1", date: "2027-01-01", name: "New Year", rowVersion: "rv1" }

afterEach(() => { vi.restoreAllMocks() })

it("creates a leave type with explicit employment type eligibility overrides", async () => {
  const save = vi.spyOn(leaveApi, "saveType").mockResolvedValue(leaveType)
  const saved = vi.fn()
  render(<LeaveTypeFormDialog options={options} companyId="company-a" onClose={vi.fn()} onSaved={saved} />)
  fireEvent.change(screen.getByRole("textbox", { name: "Code" }), { target: { value: "VAC" } })
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Vacation Leave" } })
  fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: " Annual vacation " } })
  fireEvent.change(screen.getByLabelText(/^Minimum notice days/), { target: { value: "2" } })
  fireEvent.change(screen.getByLabelText(/^Maximum days per request/), { target: { value: "5" } })
  fireEvent.click(screen.getByRole("checkbox", { name: "Paid leave" }))
  fireEvent.change(screen.getByLabelText(/^Permanent \(PERMANENT\)/), { target: { value: "eligible" } })
  fireEvent.change(screen.getByLabelText(/^Contractual \(CONTRACTUAL\)/), { target: { value: "ineligible" } })
  fireEvent.click(screen.getByRole("button", { name: "Create leave type" }))

  await waitFor(() => expect(saved).toHaveBeenCalledWith(leaveType))
  expect(save).toHaveBeenCalledWith(expect.objectContaining({
    code: "VAC", name: "Vacation Leave", description: "Annual vacation", isPaid: false, minimumNoticeDays: 2,
    maximumDaysPerRequest: 5, defaultEligible: true, isActive: true,
    eligibility: [
      { employmentTypeId: "type-permanent", isEligible: true },
      { employmentTypeId: "type-contract", isEligible: false },
    ],
  }), undefined, "company-a")
})

it("previews a server-calculated leave request with holiday exclusions and daily breakdown", async () => {
  const result: LeavePreviewResult = {
    leaveTypeId: leaveType.id, startDate: "2027-01-04", endDate: "2027-01-08", totalDays: 4,
    days: [
      { date: "2027-01-04", portion: 1, days: 1 }, { date: "2027-01-05", portion: 1, days: 1 },
      { date: "2027-01-07", portion: 1, days: 1 }, { date: "2027-01-08", portion: 2, days: 0.5 },
    ],
    timeZoneId: "Asia/Manila", localToday: "2026-12-28", earliestStartDate: "2026-12-30",
    minimumNoticeDays: 2, maximumDaysPerRequest: 5, workingDaysInRange: 4,
    holidaysInRange: ["2027-01-06"], employmentTypeId: "type-permanent", isEligibleForEmploymentType: true,
  }
  const preview = vi.spyOn(leaveApi, "preview").mockResolvedValue(result)
  render(<LeavePreviewDialog leaveType={leaveType} options={options} companyId="company-a" onClose={vi.fn()} />)
  fireEvent.change(screen.getByLabelText(/^Start date/), { target: { value: "2027-01-04" } })
  fireEvent.change(screen.getByLabelText(/^End date/), { target: { value: "2027-01-08" } })
  await pickSearchOption(screen.getByLabelText(/^Employment type/), /Permanent/)
  fireEvent.click(screen.getByRole("button", { name: "Calculate preview" }))

  const panel = within(await screen.findByRole("region", { name: "Leave calculation preview" }))
  expect(panel.getByText("Total leave days").closest("div")?.querySelector("dd")?.textContent).toBe("4")
  expect(panel.getByText(/Holidays excluded: 2027-01-06/)).toBeTruthy()
  expect(panel.getByText(/2027-01-08 · Half day/)).toBeTruthy()
  expect(preview).toHaveBeenCalledWith(leaveType.id,
    { startDate: "2027-01-04", endDate: "2027-01-08", days: null, employmentTypeId: "type-permanent" },
    "company-a")
})

it("saves the working week with the current row version", async () => {
  const save = vi.spyOn(leaveApi, "saveWorkweek").mockResolvedValue({ ...workweek, saturday: true, rowVersion: "rv2" })
  const saved = vi.fn()
  render(<WorkweekForm workweek={workweek} companyId="company-a" canManage onSaved={saved} />)
  fireEvent.click(screen.getByRole("checkbox", { name: "Saturday" }))
  fireEvent.click(screen.getByRole("button", { name: "Save working week" }))
  await waitFor(() => expect(saved).toHaveBeenCalledWith("Working week saved."))
  expect(save).toHaveBeenCalledWith({
    monday: true, tuesday: true, wednesday: true, thursday: true, friday: true, saturday: true, sunday: false,
    rowVersion: "rv1",
  }, "company-a")
})

it("adds and deletes a holiday with its row version", async () => {
  const add = vi.spyOn(leaveApi, "addHoliday").mockResolvedValue(holiday)
  const onSaved = vi.fn()
  const first = render(<HolidayFormDialog companyId="company-a" onClose={vi.fn()} onSaved={onSaved} />)
  fireEvent.change(screen.getByLabelText(/^Holiday date/), { target: { value: "2027-01-01" } })
  fireEvent.change(screen.getByLabelText(/^Holiday name/), { target: { value: "New Year" } })
  fireEvent.click(screen.getByRole("button", { name: "Add holiday" }))
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(holiday))
  expect(add).toHaveBeenCalledWith({ date: "2027-01-01", name: "New Year", rowVersion: undefined }, "company-a")
  first.unmount()

  const remove = vi.spyOn(leaveApi, "deleteHoliday").mockResolvedValue(undefined as never)
  const onDeleted = vi.fn()
  render(<DeleteHolidayDialog holiday={holiday} companyId="company-a" onClose={vi.fn()} onDeleted={onDeleted} />)
  fireEvent.click(screen.getByRole("button", { name: "Delete holiday" }))
  await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('Holiday "New Year" deleted.'))
  expect(remove).toHaveBeenCalledWith("holiday-1", "rv1", "company-a")
})
