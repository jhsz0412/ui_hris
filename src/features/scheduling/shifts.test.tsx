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

it("submits flexible core scheduling and grace period settings", async () => {
  const save = vi.spyOn(schedulingApi, "saveShift").mockRejectedValue(new Error("Example error"))
  render(<ShiftEditor company="company-a" close={vi.fn()} saved={vi.fn()} />)
  expect(screen.queryByLabelText("Required net minutes")).toBeNull()
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "FLEX" } })
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Flexible day" } })
  fireEvent.change(screen.getByLabelText("Shift type"), { target: { value: "5" } })
  fireEvent.change(screen.getByLabelText("Required net minutes"), { target: { value: "450" } })
  fireEvent.change(screen.getByLabelText("Earliest time-in"), { target: { value: "08:00" } })
  fireEvent.change(screen.getByLabelText("Latest time-in"), { target: { value: "09:30" } })
  fireEvent.change(screen.getByLabelText("Latest time-out"), { target: { value: "18:00" } })
  fireEvent.change(screen.getByLabelText("Core start (optional)"), { target: { value: "10:00" } })
  fireEvent.change(screen.getByLabelText("Core end (optional)"), { target: { value: "15:00" } })
  fireEvent.change(screen.getByLabelText("Break rule"), { target: { value: "2" } })
  fireEvent.click(screen.getByLabelText("Enable grace period"))
  fireEvent.change(screen.getByLabelText("Grace minutes"), { target: { value: "10" } })
  fireEvent.click(screen.getByLabelText("Start grace from scheduled start"))
  fireEvent.change(screen.getByLabelText("Pre-shift capture minutes"), { target: { value: "15" } })
  fireEvent.change(screen.getByLabelText("Post-shift capture minutes"), { target: { value: "30" } })
  fireEvent.click(screen.getByRole("button", { name: "Save shift" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company-a", expect.objectContaining({
    shiftType: 5, schedulingMode: 2,
    gracePeriod: { enabled: true, minutes: 10, startFromGrace: true, preCaptureMinutes: 15, postCaptureMinutes: 30 },
    flexible: {
      requiredNetMinutes: 450, earliestTimeIn: "08:00:00", latestTimeIn: "09:30:00", latestTimeOut: "18:00:00",
      breakRule: 2, coreStart: "10:00:00", coreEnd: "15:00:00",
    },
  }), undefined))
})
