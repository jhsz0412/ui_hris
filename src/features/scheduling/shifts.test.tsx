import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { ShiftEditor } from "./ShiftDefinitionsPage"
import { schedulingApi } from "./scheduling-api"

afterEach(() => { vi.restoreAllMocks() })

it("submits an overnight shift with explicit break offsets", async () => {
  const save = vi.spyOn(schedulingApi, "saveShift").mockRejectedValue(new Error("Example error"))
  render(<ShiftEditor company="company-a" close={vi.fn()} saved={vi.fn()} />)
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "NIGHT" } })
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Night shift" } })
  fireEvent.change(screen.getByLabelText("Start time"), { target: { value: "22:00" } })
  fireEvent.change(screen.getByLabelText("End time"), { target: { value: "06:00" } })
  fireEvent.change(screen.getByLabelText("End day"), { target: { value: "1" } })
  fireEvent.click(screen.getByRole("button", { name: "Add break" }))
  fireEvent.change(screen.getByLabelText("Start minute"), { target: { value: "120" } })
  fireEvent.change(screen.getByLabelText("End minute"), { target: { value: "150" } })
  fireEvent.click(screen.getByRole("button", { name: "Save shift" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company-a", expect.objectContaining({
    startTime: "22:00:00", endTime: "06:00:00", endDayOffset: 1,
    breaks: [{ startMinute: 120, endMinute: 150, isPaid: false }],
  }), undefined))
})

it("submits a split shift with working segments and duration preview", async () => {
  const save = vi.spyOn(schedulingApi, "saveShift").mockRejectedValue(new Error("Example error"))
  render(<ShiftEditor company="company-a" close={vi.fn()} saved={vi.fn()} />)
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "SPLIT" } })
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Split shift" } })
  fireEvent.change(screen.getByLabelText("Shift type"), { target: { value: "4" } })
  fireEvent.change(screen.getByLabelText("Segment 1 end time"), { target: { value: "11:30" } })
  expect(screen.getByText(/Gross 7h 30m/)).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Add break" }))
  fireEvent.change(screen.getByLabelText("Start minute"), { target: { value: "60" } })
  fireEvent.change(screen.getByLabelText("End minute"), { target: { value: "75" } })
  fireEvent.click(screen.getByRole("button", { name: "Save shift" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company-a", expect.objectContaining({
    shiftType: 4, startTime: "08:00:00", endTime: "17:00:00", endDayOffset: 0,
    breaks: [{ startMinute: 60, endMinute: 75, isPaid: false }],
    segments: [
      { startDayOffset: 0, startTime: "08:00:00", endDayOffset: 0, endTime: "11:30:00" },
      { startDayOffset: 0, startTime: "13:00:00", endDayOffset: 0, endTime: "17:00:00" },
    ],
  }), undefined))
})

it("submits overtime overrides and enabled night differential windows", async () => {
  const save = vi.spyOn(schedulingApi, "saveShift").mockRejectedValue(new Error("Example error"))
  render(<ShiftEditor company="company-a" close={vi.fn()} saved={vi.fn()} />)
  expect(screen.queryByLabelText("Early start time")).toBeNull()
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "OTNIGHT" } })
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Overtime night shift" } })
  fireEvent.change(screen.getByLabelText("Maximum application minutes"), { target: { value: "45" } })
  fireEvent.change(screen.getByLabelText("Maximum unpaid break minutes"), { target: { value: "0" } })
  fireEvent.change(screen.getByLabelText("Maximum daily overtime minutes"), { target: { value: "60" } })
  fireEvent.change(screen.getByLabelText("Minimum daily overtime minutes"), { target: { value: "0" } })
  fireEvent.change(screen.getByLabelText("Minimum application overtime minutes"), { target: { value: "30" } })
  fireEvent.change(screen.getByLabelText("Overtime before shift"), { target: { value: "false" } })
  fireEvent.change(screen.getByLabelText("Overtime after shift"), { target: { value: "true" } })
  fireEvent.change(screen.getByLabelText("Auto break threshold minutes"), { target: { value: "120" } })
  fireEvent.change(screen.getByLabelText("Auto break deduction minutes"), { target: { value: "20" } })
  fireEvent.click(screen.getByLabelText("Enable early night differential"))
  fireEvent.change(screen.getByLabelText("Early start time"), { target: { value: "22:30" } })
  fireEvent.change(screen.getByLabelText("Early end time"), { target: { value: "01:00" } })
  fireEvent.click(screen.getByLabelText("Enable late night differential"))
  fireEvent.change(screen.getByLabelText("Late start time"), { target: { value: "01:00" } })
  fireEvent.change(screen.getByLabelText("Late end time"), { target: { value: "03:00" } })
  fireEvent.click(screen.getByRole("button", { name: "Save shift" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company-a", expect.objectContaining({
    overtime: {
      maximumApplicationMinutes: 45, maximumUnpaidBreakMinutes: 0, maximumDailyMinutes: 60,
      minimumDailyMinutes: 0, minimumApplicationMinutes: 30, allowBeforeShift: false, allowAfterShift: true,
      autoBreakThresholdMinutes: 120, autoBreakDeductionMinutes: 20,
    },
    nightDifferential: [
      { kind: 1, enabled: true, startDayOffset: 0, startTime: "22:30:00", endDayOffset: 1, endTime: "01:00:00" },
      { kind: 2, enabled: true, startDayOffset: 1, startTime: "01:00:00", endDayOffset: 1, endTime: "03:00:00" },
    ],
  }), undefined))
})

it("submits overnight flexible core scheduling and grace period settings", async () => {
  const save = vi.spyOn(schedulingApi, "saveShift").mockRejectedValue(new Error("Example error"))
  render(<ShiftEditor company="company-a" close={vi.fn()} saved={vi.fn()} />)
  expect(screen.queryByLabelText("Required net minutes")).toBeNull()
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "FLEX" } })
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Flexible night" } })
  fireEvent.change(screen.getByLabelText("Shift type"), { target: { value: "5" } })
  fireEvent.change(screen.getByLabelText("Start time", { exact: true }), { target: { value: "22:00" } })
  fireEvent.change(screen.getByLabelText("End time", { exact: true }), { target: { value: "05:00" } })
  expect((screen.getByLabelText("End day", { exact: true }) as HTMLSelectElement).value).toBe("1")
  fireEvent.change(screen.getByLabelText("Required net minutes"), { target: { value: "420" } })
  fireEvent.change(screen.getByLabelText("Earliest time-in"), { target: { value: "21:00" } })
  fireEvent.change(screen.getByLabelText("Latest time-in", { exact: true }), { target: { value: "23:00" } })
  fireEvent.change(screen.getByLabelText("Latest time-out", { exact: true }), { target: { value: "06:00" } })
  fireEvent.change(screen.getByLabelText("Latest time-out day"), { target: { value: "1" } })
  fireEvent.change(screen.getByLabelText("Core start (optional)"), { target: { value: "23:00" } })
  fireEvent.change(screen.getByLabelText("Core end (optional)"), { target: { value: "03:00" } })
  fireEvent.change(screen.getByLabelText("Core end day"), { target: { value: "1" } })
  fireEvent.change(screen.getByLabelText("Break rule"), { target: { value: "2" } })
  fireEvent.click(screen.getByLabelText("Enable grace period"))
  fireEvent.change(screen.getByLabelText("Grace minutes"), { target: { value: "10" } })
  fireEvent.click(screen.getByLabelText("Start counting lateness after the grace period"))
  fireEvent.change(screen.getByLabelText("Pre-shift capture minutes"), { target: { value: "15" } })
  fireEvent.change(screen.getByLabelText("Post-shift capture minutes"), { target: { value: "30" } })
  fireEvent.click(screen.getByRole("button", { name: "Save shift" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company-a", expect.objectContaining({
    shiftType: 5, schedulingMode: 2, endDayOffset: 1,
    gracePeriod: { enabled: true, minutes: 10, startFromGrace: true, preCaptureMinutes: 15, postCaptureMinutes: 30 },
    flexible: {
      requiredNetMinutes: 420, earliestTimeIn: "21:00:00", latestTimeIn: "23:00:00", latestTimeOut: "06:00:00",
      breakRule: 2, coreStart: "23:00:00", coreEnd: "03:00:00", latestTimeOutDayOffset: 1, coreEndDayOffset: 1,
    },
  }), undefined))
})
