import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import ScheduleAdministrationPage from "./ScheduleAdministrationPage"
import { schedulesApi, type AssignmentPreview, type ScheduleDay, type ScheduleOptions, type Shift } from "./scheduling-api"
import { pickSearchOption } from "@/test/searchable-select"

vi.mock("@/features/auth/hooks/use-account", () => ({ usePermission: () => true }))
vi.mock("@/services/company-context", () => ({
  useCompanyIds: () => ["company"], useWriteCompanyId: () => "company", useCompanyGeneration: () => 0,
}))

const dayShift: Shift = {
  id: "shift-1", revisionId: "rev-day", version: 1, code: "DAY", name: "Day shift", description: "",
  shiftType: 1, schedulingMode: 1, startTime: "09:00:00", endTime: "17:00:00", endDayOffset: 0,
  isActive: true, breaks: [], segments: [],
  gracePeriod: { enabled: false, minutes: 0, startFromGrace: false, preCaptureMinutes: 0, postCaptureMinutes: 0 },
  grossMinutes: 480, breakMinutes: 0, unpaidBreakMinutes: 0, expectedMinutes: 480,
}
const options: ScheduleOptions = {
  employees: [
    { id: "emp-1", name: "Alice Admin", number: "ADMIN-001", departmentId: "dept-1" },
    { id: "emp-2", name: "Bob Builder", number: "ADMIN-002", departmentId: "dept-1" },
  ],
  departments: [{ id: "dept-1", name: "Administration" }],
  patterns: [{ revisionId: "pattern-rev", name: "Rotation three", version: 1, cycleLength: 3, kind: 2 }],
  localToday: "2027-01-04",
  shifts: [dayShift],
}
const previewBase: AssignmentPreview = {
  effectiveFrom: "2027-01-04", effectiveTo: "2027-01-10", durationDays: 7,
  workingDays: 5, restDays: 2, totalExpectedMinutes: 2400,
  days: [
    { employeeId: "emp-1", workDate: "2027-01-04", isRest: false, shiftName: "Day shift", shiftRevisionId: "rev-day",
      startsAt: "2027-01-04T09:00:00+00:00", endsAt: "2027-01-04T17:00:00+00:00", expectedMinutes: 480, timeZoneId: "UTC" },
    { employeeId: "emp-1", workDate: "2027-01-09", isRest: true, expectedMinutes: 0, timeZoneId: "UTC" },
  ],
  conflicts: [], canSave: true, requiresReplacement: false, requiresAcknowledgement: false,
}
const scheduleDay = (workDate: string, isPublished: boolean): ScheduleDay => ({
  employeeId: "emp-1", workDate, status: 1, isPublished, shiftName: "Day shift", expectedMinutes: 480,
  startsAt: workDate + "T09:00:00+00:00", endsAt: workDate + "T17:00:00+00:00", breaks: [],
})

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><ScheduleAdministrationPage /></QueryClientProvider>)
}

afterEach(() => { vi.restoreAllMocks() })

it("previews bulk range assignment, acknowledges conflicts and saves with an idempotency key", async () => {
  vi.spyOn(schedulesApi, "options").mockResolvedValue(options)
  const targets = vi.spyOn(schedulesApi, "targets").mockResolvedValue(options.employees)
  renderPage()
  await screen.findByRole("combobox", { name: "Department" })
  fireEvent.click(screen.getByRole("button", { name: "Preview targets" }))
  await waitFor(() => expect(targets).toHaveBeenCalledWith("company", [], null, null))
  const bob = await screen.findByRole("checkbox", { name: /Bob Builder · ADMIN-002/ })
  expect((bob as HTMLInputElement).checked).toBe(true)
  fireEvent.click(bob)
  const selectAll = screen.getByRole("button", { name: "Select all authorized results" })
  expect((selectAll as HTMLButtonElement).disabled).toBe(false)
  fireEvent.click(selectAll)
  expect((screen.getByRole("checkbox", { name: /Bob Builder · ADMIN-002/ }) as HTMLInputElement).checked).toBe(true)

  fireEvent.change(screen.getByLabelText("Assignment name"), { target: { value: "Weekday coverage" } })
  fireEvent.change(screen.getByLabelText("Assignment Type"), { target: { value: "1" } })
  expect(screen.getByRole("group", { name: "Working days" })).toBeTruthy()
  expect(screen.queryByRole("combobox", { name: "Work schedule template" })).toBeNull()
  await pickSearchOption(screen.getByRole("combobox", { name: "Work shift" }), /DAY · Day shift/)
  fireEvent.click(screen.getByLabelText("Friday"))
  fireEvent.click(screen.getByLabelText("Sunday"))
  fireEvent.change(screen.getByLabelText("Effective from"), { target: { value: "2027-01-04" } })
  fireEvent.change(screen.getByLabelText("Effective through"), { target: { value: "2027-01-10" } })
  fireEvent.change(screen.getByLabelText("Remarks"), { target: { value: "Bulk coverage" } })

  const previewSpy = vi.spyOn(schedulesApi, "previewAssignment")
    .mockResolvedValueOnce({
      ...previewBase,
      conflicts: [{
        type: 3, employeeId: "emp-1", workDate: "2027-01-04",
        message: "ADMIN-001 already has a published schedule on 2027-01-04; explicit replacement is required.",
        canReplace: true,
      }],
      canSave: false, requiresReplacement: true,
    })
    .mockResolvedValueOnce({ ...previewBase, canSave: true })
  fireEvent.click(screen.getByRole("button", { name: "Preview assignment" }))
  expect(await screen.findByText(/already has a published schedule/)).toBeTruthy()
  expect(screen.getByText(/Replaceable/)).toBeTruthy()
  expect(previewSpy).toHaveBeenCalledTimes(1)
  const firstInput = previewSpy.mock.calls[0][1]
  expect(firstInput).toEqual(expect.objectContaining({
    employeeIds: ["emp-1", "emp-2"], assignmentType: 1, shiftRevisionId: "rev-day",
    workingDays: [1, 2, 3, 4, 7], patternVersionId: "00000000-0000-0000-0000-000000000000",
    cycleAnchorDate: "0001-01-01", effectiveFrom: "2027-01-04", effectiveTo: "2027-01-10",
    name: "Weekday coverage", remarks: "Bulk coverage", replaceConflicts: false,
  }))
  expect(typeof firstInput.operationId).toBe("string")
  expect((screen.getByRole("button", { name: "Assign to confirmed targets" }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByLabelText("Replace conflicting future schedules and acknowledge affected leave/overtime"))
  await waitFor(() => expect(previewSpy).toHaveBeenCalledTimes(2))
  expect(previewSpy.mock.calls[1][1]).toEqual(expect.objectContaining({ replaceConflicts: true }))
  await waitFor(() => expect((screen.getByRole("button", { name: "Assign to confirmed targets" }) as HTMLButtonElement).disabled).toBe(false))

  const assign = vi.spyOn(schedulesApi, "assign").mockResolvedValue([
    { id: "a-1", employeeId: "emp-1", patternVersionId: "generated", cycleAnchorDate: "2027-01-04",
      effectiveFrom: "2027-01-04", effectiveTo: "2027-01-10", name: "Weekday coverage", assignmentType: 1,
      createdAtUtc: "2027-01-01T00:00:00Z", durationDays: 7 },
    { id: "a-2", employeeId: "emp-2", patternVersionId: "generated", cycleAnchorDate: "2027-01-04",
      effectiveFrom: "2027-01-04", effectiveTo: "2027-01-10", name: "Weekday coverage", assignmentType: 1,
      createdAtUtc: "2027-01-01T00:00:00Z", durationDays: 7 },
  ])
  fireEvent.click(screen.getByRole("button", { name: "Assign to confirmed targets" }))
  await waitFor(() => expect(assign).toHaveBeenCalled())
  expect(assign.mock.calls[0][2]).toBeUndefined()
  expect(assign.mock.calls[0][1]).toEqual(expect.objectContaining({
    replaceConflicts: true, operationId: firstInput.operationId,
  }))
  expect(await screen.findByText("2 assignments saved.")).toBeTruthy()
})

it("switches to template rotation fields and publishes with explicit replacement", async () => {
  vi.spyOn(schedulesApi, "options").mockResolvedValue(options)
  vi.spyOn(schedulesApi, "targets").mockResolvedValue([options.employees[0]])
  renderPage()
  await screen.findByRole("combobox", { name: "Department" })
  fireEvent.click(screen.getByRole("button", { name: "Preview targets" }))
  await screen.findByRole("combobox", { name: "Work schedule template" })
  expect(screen.queryByRole("group", { name: "Working days" })).toBeNull()
  await pickSearchOption(screen.getByRole("combobox", { name: "Work schedule template" }), /Rotation three · Version 1/)
  fireEvent.change(screen.getByLabelText("Rotation start position"), { target: { value: "2" } })
  fireEvent.change(screen.getByLabelText("Effective from"), { target: { value: "2027-01-04" } })
  fireEvent.change(screen.getByLabelText("Effective through"), { target: { value: "2027-01-06" } })
  const previewAssignment = vi.spyOn(schedulesApi, "previewAssignment").mockResolvedValue({
    ...previewBase, effectiveFrom: "2027-01-04", effectiveTo: "2027-01-06", durationDays: 3,
    workingDays: 1, restDays: 2, totalExpectedMinutes: 480,
  })
  fireEvent.click(screen.getByRole("button", { name: "Preview assignment" }))
  await waitFor(() => expect(previewAssignment).toHaveBeenCalled())
  expect(previewAssignment.mock.calls[0][1]).toEqual(expect.objectContaining({
    employeeIds: ["emp-1"], assignmentType: 2, patternVersionId: "pattern-rev",
    templateRevisionId: "pattern-rev", rotationStartPosition: 2, shiftRevisionId: null, workingDays: null,
  }))

  fireEvent.change(screen.getByLabelText("Publish from"), { target: { value: "2027-01-04" } })
  fireEvent.change(screen.getByLabelText("Publish through"), { target: { value: "2027-01-05" } })
  fireEvent.click(screen.getByLabelText("Replace conflicting future schedules"))
  const publish = vi.spyOn(schedulesApi, "publish")
    .mockResolvedValueOnce({
      days: [scheduleDay("2027-01-04", false), scheduleDay("2027-01-05", false)], errors: [], created: 0,
      requiresReconciliation: true, reconciliation: [{ recordType: "Leave", recordId: "leave-1", employeeId: "emp-1",
        workDate: "2027-01-04", status: "Approved", message: "Review the approved leave record." }],
    })
    .mockResolvedValueOnce({
      days: [scheduleDay("2027-01-04", true), scheduleDay("2027-01-05", true)], errors: [], created: 2,
    })
  fireEvent.click(screen.getByRole("button", { name: "Preview publication" }))
  await waitFor(() => expect(publish).toHaveBeenCalledTimes(1))
  expect(publish.mock.calls[0][2]).toBe(true)
  expect(publish.mock.calls[0][1]).toEqual(expect.objectContaining({
    employeeIds: ["emp-1"], from: "2027-01-04", to: "2027-01-05", replaceConflicts: true,
  }))
  const publicationInput = publish.mock.calls[0][1]
  expect(typeof publicationInput.operationId).toBe("string")
  expect(await screen.findByText("Record leave-1")).toBeTruthy()
  expect((screen.getByRole("button", { name: "Publish schedule" }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.click(screen.getByLabelText(/I reviewed the affected records/))
  fireEvent.click(screen.getByRole("button", { name: "Publish schedule" }))
  await waitFor(() => expect(publish).toHaveBeenCalledTimes(2))
  expect(publish.mock.calls[1][2]).toBe(false)
  expect(publish.mock.calls[1][1]).toEqual(expect.objectContaining({
    replaceConflicts: true, operationId: publicationInput.operationId, acknowledgeReconciliation: true,
  }))
  expect(await screen.findByText("2 schedule days published.")).toBeTruthy()
})
