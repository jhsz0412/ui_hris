import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { pickSearchOption } from "@/test/searchable-select"
import { PatternEditor, PatternPreview } from "./SchedulePatternsPage"
import { patternsApi, type Pattern, type PatternPreview as PatternPreviewRow, type Shift } from "./scheduling-api"

const dayShift: Shift = {
  id: "shift-1", revisionId: "rev-1", version: 1, code: "DAY", name: "Day shift", description: "",
  shiftType: 1, schedulingMode: 1, startTime: "09:00:00", endTime: "17:00:00", endDayOffset: 0,
  isActive: true, breaks: [], segments: [],
  gracePeriod: { enabled: false, minutes: 0, startFromGrace: false, preCaptureMinutes: 0, postCaptureMinutes: 0 },
  grossMinutes: 480, breakMinutes: 0, unpaidBreakMinutes: 0, expectedMinutes: 480,
}
const splitShift: Shift = {
  ...dayShift, id: "shift-2", revisionId: "rev-2", code: "SPLIT", name: "Split shift", shiftType: 4,
  segments: [
    { startDayOffset: 0, startTime: "08:00", endDayOffset: 0, endTime: "12:00" },
    { startDayOffset: 0, startTime: "13:00", endDayOffset: 0, endTime: "17:00" },
  ],
}
const pattern: Pattern = {
  id: "pattern-1", revisionId: "pattern-rev-1", version: 1, code: "FRONT", name: "Front desk",
  description: "Weekend night coverage", kind: 2, cycleLength: 2, isActive: true, rowVersion: "AAAA",
  days: [
    { dayNumber: 1, shiftRevisionId: "rev-1", isRest: false, lineName: "Front desk line", location: "Lobby",
      startTimeOverride: "10:00:00", endTimeOverride: "14:00:00", endDayOffsetOverride: 0 },
    { dayNumber: 2, shiftRevisionId: null, isRest: true, lineName: "Off", location: null },
  ],
}

afterEach(() => { vi.restoreAllMocks() })

it("submits a pattern with description, line metadata and a time override", async () => {
  vi.spyOn(patternsApi, "shifts").mockResolvedValue([dayShift])
  vi.spyOn(patternsApi, "locations").mockResolvedValue([{ id: "loc-1", name: "Lobby" }])
  const save = vi.spyOn(patternsApi, "save").mockRejectedValue(new Error("Example error"))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>
    <PatternEditor company="company-a" close={vi.fn()} saved={vi.fn()} />
  </QueryClientProvider>)
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "FRONT" } })
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Front desk" } })
  fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Weekend coverage" } })
  fireEvent.change(screen.getByLabelText("Cycle days"), { target: { value: "2" } })
  const dayOne = screen.getByRole("group", { name: "Day 1" })
  const dayTwo = screen.getByRole("group", { name: "Day 2" })
  await pickSearchOption(within(dayOne).getByRole("combobox", { name: "Shift or rest" }), /DAY · Day shift/)
  fireEvent.change(within(dayOne).getByLabelText("Line name"), { target: { value: "Front desk line" } })
  await pickSearchOption(within(dayOne).getByRole("combobox", { name: "Work location" }), /Lobby/)
  fireEvent.click(within(dayOne).getByLabelText("Override shift time"))
  fireEvent.change(within(dayOne).getByLabelText("Start time"), { target: { value: "10:00" } })
  fireEvent.change(within(dayOne).getByLabelText("End time"), { target: { value: "14:00" } })
  await pickSearchOption(within(dayTwo).getByRole("combobox", { name: "Shift or rest" }), /Rest day/)
  fireEvent.change(within(dayTwo).getByLabelText("Line name"), { target: { value: "Off" } })
  expect(within(dayTwo).queryByLabelText("Override shift time")).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "Save pattern" }))
  await waitFor(() => expect(save).toHaveBeenCalledWith("company-a", expect.objectContaining({
    code: "FRONT", name: "Front desk", description: "Weekend coverage", cycleLength: 2,
    days: [
      { dayNumber: 1, isRest: false, shiftRevisionId: "rev-1", lineName: "Front desk line", location: null, workLocationId: "loc-1",
        startTimeOverride: "10:00:00", endTimeOverride: "14:00:00", endDayOffsetOverride: 0 },
      { dayNumber: 2, isRest: true, shiftRevisionId: null, lineName: "Off", location: null,
        startTimeOverride: null, endTimeOverride: null, endDayOffsetOverride: null },
    ],
  }), undefined))
})

it("disables time overrides for split shifts", async () => {
  vi.spyOn(patternsApi, "shifts").mockResolvedValue([splitShift])
  vi.spyOn(patternsApi, "locations").mockResolvedValue([])
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>
    <PatternEditor company="company-a" close={vi.fn()} saved={vi.fn()} />
  </QueryClientProvider>)
  const dayOne = screen.getByRole("group", { name: "Day 1" })
  await pickSearchOption(within(dayOne).getByRole("combobox", { name: "Shift or rest" }), /SPLIT · Split shift/)
  expect((within(dayOne).getByLabelText("Override shift time") as HTMLInputElement).disabled).toBe(true)
  expect(within(dayOne).getByText("Time overrides apply only to fixed non-split shifts.")).toBeTruthy()
})

it("shows line metadata and overridden preview intervals", async () => {
  const rows: PatternPreviewRow[] = [{
    workDate: "2027-01-04", cycleDay: 1, isRest: false, shiftName: "Front desk line",
    lineName: "Front desk line", location: "Lobby", isTimeOverridden: true,
    shift: {
      interval: { start: "2027-01-04T10:00:00+00:00", end: "2027-01-04T14:00:00+00:00" },
      unpaidBreaks: [], expectedMinutes: 240, timeZoneId: "UTC",
    },
  }]
  const preview = vi.spyOn(patternsApi, "preview").mockResolvedValue(rows)
  render(<PatternPreview company="company-a" pattern={pattern} close={vi.fn()} />)
  expect(screen.getByText("Weekend night coverage")).toBeTruthy()
  expect(screen.getByText(/Day 1: Front desk line · Lobby · Override 10:00 to 14:00/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Cycle day one"), { target: { value: "2027-01-04" } })
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2027-01-04" } })
  fireEvent.change(screen.getByLabelText("Through"), { target: { value: "2027-01-04" } })
  fireEvent.click(screen.getByRole("button", { name: "Preview pattern" }))
  await waitFor(() => expect(preview).toHaveBeenCalledWith("company-a", "pattern-1", "2027-01-04", "2027-01-04", "2027-01-04"))
  expect(await screen.findByText("Lobby")).toBeTruthy()
  expect(screen.getByText(/\(override\)/)).toBeTruthy()
})
