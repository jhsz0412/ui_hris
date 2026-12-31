import { FormField } from "@/components/ui/form-field"
import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import {
  schedulingApi, type FlexibleSettingsInput, type GracePeriodInput, type NightDifferentialInput,
  type OvertimeSettingsInput, type ResolvedShift, type Shift, type ShiftInput, type ShiftSegmentInput,
} from "./scheduling-api"
import { useSchedulingCompany } from "./use-scheduling-company"

const shiftTypes = [
  { value: 1, label: "Day" },
  { value: 2, label: "Mid" },
  { value: 3, label: "Night" },
  { value: 4, label: "Split" },
  { value: 5, label: "Flexible" },
]
const schedulingModes = [
  { value: 1, label: "Fixed" },
  { value: 2, label: "Flexible — core hours" },
  { value: 3, label: "Flexible — required duration" },
]
const breakRules = [
  { value: 1, label: "Fixed breaks" },
  { value: 2, label: "Flexible breaks" },
]
const typeLabel = (value?: number) => shiftTypes.find(item => item.value === value)?.label ?? "Day"
const modeLabel = (value?: number) => schedulingModes.find(item => item.value === value)?.label ?? "Fixed"
const breakRuleLabel = (value?: number) => breakRules.find(item => item.value === value)?.label ?? "Fixed breaks"
const defaultGrace: GracePeriodInput = {
  enabled: false, minutes: 0, startFromGrace: false, preCaptureMinutes: 0, postCaptureMinutes: 0,
}
const defaultFlexible: FlexibleSettingsInput = {
  requiredNetMinutes: 480, earliestTimeIn: "07:00", latestTimeIn: "10:00", latestTimeOut: "19:00",
  breakRule: 1, coreStart: null, coreEnd: null,
}
const defaultOvertime: OvertimeSettingsInput = {
  maximumApplicationMinutes: null, maximumUnpaidBreakMinutes: null, maximumDailyMinutes: null,
  minimumDailyMinutes: null, minimumApplicationMinutes: null, allowBeforeShift: null,
  allowAfterShift: null, autoBreakThresholdMinutes: null, autoBreakDeductionMinutes: null,
}
const defaultNightDifferential: NightDifferentialInput[] = [
  { kind: 1, enabled: false, startDayOffset: 0, startTime: "22:00", endDayOffset: 1, endTime: "00:00" },
  { kind: 2, enabled: false, startDayOffset: 1, startTime: "00:00", endDayOffset: 1, endTime: "02:00" },
]
const nightLabel = (kind: number) => kind === 1 ? "Early" : "Late"
const dayOffsetLabel = (value: number) => value === 0 ? "Work day" : value === 1 ? "Next day" : "Day +2"
const numberOrNull = (value: string) => value.trim() === "" ? null : Number(value)
const numberText = (value: number | null | undefined) => value == null ? "" : String(value)
function normalizeNightDifferential(values?: NightDifferentialInput[] | null): NightDifferentialInput[] {
  const rows = values ?? []
  return defaultNightDifferential.map(fallback => {
    const stored = rows.find(item => item.kind === fallback.kind)
    return stored ? { ...fallback, ...stored } : { ...fallback }
  })
}
function hasOvertimeValues(value?: OvertimeSettingsInput | null) {
  return !!value && Object.values(value).some(item => item !== null && item !== undefined)
}
function overtimeSummary(value: OvertimeSettingsInput) {
  const parts: string[] = []
  const addNumber = (label: string, item: number | null | undefined) => {
    if (item != null) parts.push(`${label} ${item}m`)
  }
  addNumber("Max application", value.maximumApplicationMinutes)
  addNumber("Max unpaid break", value.maximumUnpaidBreakMinutes)
  addNumber("Max daily", value.maximumDailyMinutes)
  addNumber("Min daily", value.minimumDailyMinutes)
  addNumber("Min application", value.minimumApplicationMinutes)
  addNumber("Auto break threshold", value.autoBreakThresholdMinutes)
  addNumber("Auto break deduction", value.autoBreakDeductionMinutes)
  if (value.allowBeforeShift != null) parts.push(`Before shift ${value.allowBeforeShift ? "allowed" : "disallowed"}`)
  if (value.allowAfterShift != null) parts.push(`After shift ${value.allowAfterShift ? "allowed" : "disallowed"}`)
  return parts.join(" · ")
}
const defaults: ShiftInput = {
  code: "", name: "", description: "", shiftType: 1, schedulingMode: 1, startTime: "09:00", endTime: "17:00",
  endDayOffset: 0, isActive: true, breaks: [], segments: [], gracePeriod: defaultGrace,
}
const clock = (value?: string | null) => value ? value.slice(11, 16) : "—"
const defaultSegments: ShiftSegmentInput[] = [
  { startDayOffset: 0, startTime: "08:00", endDayOffset: 0, endTime: "12:00" },
  { startDayOffset: 0, startTime: "13:00", endDayOffset: 0, endTime: "17:00" },
]
const asTime = (value: string) => value.length === 5 ? value + ":00" : value
const minutesOf = (value: string) => {
  const [hours, minutes] = value.slice(0, 5).split(":").map(Number)
  return (hours || 0) * 60 + (minutes || 0)
}
const formatDuration = (minutes: number) => {
  if (minutes <= 0) return "0m"
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return hours ? `${hours}h${rest ? ` ${rest}m` : ""}` : `${rest}m`
}
function calculateShiftMinutes(input: ShiftInput) {
  const split = input.shiftType === 4
  const gross = split
    ? (input.segments ?? []).reduce((total, segment) => total + Math.max(0,
      segment.endDayOffset * 1440 + minutesOf(segment.endTime) - (segment.startDayOffset * 1440 + minutesOf(segment.startTime))), 0)
    : Math.max(0, input.endDayOffset * 1440 + minutesOf(input.endTime) - minutesOf(input.startTime))
  const breakMinutes = input.breaks.reduce((total, item) => total + Math.max(0, item.endMinute - item.startMinute), 0)
  const unpaid = input.breaks.filter(item => !item.isPaid)
    .reduce((total, item) => total + Math.max(0, item.endMinute - item.startMinute), 0)
  return { gross, breakMinutes, unpaid, net: Math.max(0, gross - unpaid) }
}

export function ShiftEditor({ company, shift, close, saved }: {
  company: string; shift?: Shift; close: () => void; saved: () => void
}) {
  const initial: ShiftInput = shift ? {
    ...defaults, ...shift,
    gracePeriod: { ...defaultGrace, ...(shift.gracePeriod ?? {}) },
    flexible: shift.flexible ? { ...defaultFlexible, ...shift.flexible } : undefined,
    overtime: { ...defaultOvertime, ...(shift.overtime ?? {}) },
    nightDifferential: normalizeNightDifferential(shift.nightDifferential),
    segments: shift.segments ?? [],
  } : {
    ...defaults, gracePeriod: { ...defaultGrace }, overtime: { ...defaultOvertime },
    nightDifferential: normalizeNightDifferential(), breaks: [], segments: [],
  }
  const [input, setInput] = useState<ShiftInput>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const duration = calculateShiftMinutes(input)
  const segments = input.segments ?? []
  const grace = input.gracePeriod ?? defaultGrace
  const flexible = input.flexible ?? defaultFlexible
  const overtime = input.overtime ?? defaultOvertime
  const nightDifferential = input.nightDifferential ?? defaultNightDifferential
  const schedulingMode = input.schedulingMode ?? 1
  function update<K extends keyof ShiftInput>(key: K, value: ShiftInput[K]) {
    setInput(current => ({ ...current, [key]: value }))
  }
  function updateWorkingTime(field: "startTime" | "endTime", value: string) {
    setInput(current => {
      const next = { ...current, [field]: value }
      const overnight = next.startTime && next.endTime && minutesOf(next.endTime) < minutesOf(next.startTime)
      return { ...next, endDayOffset: overnight ? 1 : 0 }
    })
  }
  function updateGrace(patch: Partial<GracePeriodInput>) {
    update("gracePeriod", { ...grace, ...patch })
  }
  function updateFlexible(patch: Partial<FlexibleSettingsInput>) {
    update("flexible", { ...flexible, ...patch })
  }
  function updateOvertime(patch: Partial<OvertimeSettingsInput>) {
    update("overtime", { ...overtime, ...patch })
  }
  function updateNight(kind: number, patch: Partial<NightDifferentialInput>) {
    update("nightDifferential", nightDifferential.map(row => row.kind === kind ? { ...row, ...patch } : row))
  }
  function updateSegment(index: number, patch: Partial<ShiftSegmentInput>) {
    update("segments", segments.map((row, i) => i === index ? { ...row, ...patch } : row))
  }
  function changeType(value: number) {
    setInput(current => {
      const next = { ...current, shiftType: value }
      if (value === 4) {
        if ((current.schedulingMode ?? 1) !== 1) { next.schedulingMode = 1; next.flexible = undefined }
        if ((current.segments ?? []).length < 2) next.segments = defaultSegments
      }
      if (value === 5 && (current.schedulingMode ?? 1) === 1) {
        next.schedulingMode = 2
        next.flexible = current.flexible ?? { ...defaultFlexible }
      }
      return next
    })
  }
  function changeMode(value: number) {
    setInput(current => {
      const next = { ...current, schedulingMode: value }
      if (value === 1) {
        next.flexible = undefined
        if (current.shiftType === 5) next.shiftType = 1
      } else {
        next.flexible = current.flexible ?? { ...defaultFlexible }
        if (current.shiftType === 4) next.shiftType = 1
      }
      return next
    })
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      const split = input.shiftType === 4
      const mode = input.schedulingMode ?? 1
      const ordered = [...segments].sort((a, b) =>
        a.startDayOffset * 1440 + minutesOf(a.startTime) - (b.startDayOffset * 1440 + minutesOf(b.startTime)))
      const flex = input.flexible ?? defaultFlexible
      const body: ShiftInput = {
        ...input,
        description: input.description ?? "",
        shiftType: input.shiftType ?? 1,
        schedulingMode: mode,
        gracePeriod: { ...defaultGrace, ...input.gracePeriod },
        startTime: split && ordered.length ? asTime(ordered[0].startTime) : asTime(input.startTime),
        endTime: split && ordered.length ? asTime(ordered[ordered.length - 1].endTime) : asTime(input.endTime),
        endDayOffset: split && ordered.length ? ordered[ordered.length - 1].endDayOffset : input.endDayOffset,
        segments: split ? segments.map(item => ({ ...item, startTime: asTime(item.startTime), endTime: asTime(item.endTime) })) : undefined,
        flexible: mode === 1 ? undefined : {
          ...flex,
          requiredNetMinutes: flex.requiredNetMinutes,
          earliestTimeIn: asTime(flex.earliestTimeIn),
          latestTimeIn: asTime(flex.latestTimeIn),
          latestTimeOut: asTime(flex.latestTimeOut),
          breakRule: flex.breakRule,
          coreStart: flex.coreStart ? asTime(flex.coreStart) : null,
          coreEnd: flex.coreEnd ? asTime(flex.coreEnd) : null,
        },
        overtime: { ...defaultOvertime, ...overtime },
        nightDifferential: nightDifferential.map(item => ({
          ...item, startTime: asTime(item.startTime), endTime: asTime(item.endTime),
        })),
      }
      await schedulingApi.saveShift(company, body, shift?.id)
      saved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save shift.") }
    finally { setBusy(false) }
  }
  return <Dialog title={shift ? "Edit shift" : "New shift"} size="lg" onClose={() => { if (!busy) close() }}>
    <form onSubmit={save} className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      <fieldset disabled={busy} className="space-y-4">
        <section className="space-y-3" aria-label="Shift details">
          <h3 className="text-sm font-semibold text-foreground">Shift details</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Code">
              <Input maxLength={30} required value={input.code} onChange={event => update("code", event.target.value)} />
            </FormField>
            <FormField label="Name">
              <Input maxLength={100} required value={input.name} onChange={event => update("name", event.target.value)} />
            </FormField>
            <FormField label="Shift type">
              <Select value={input.shiftType ?? 1} onChange={event => changeType(Number(event.target.value))}>
              {shiftTypes.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select>
            </FormField>
            <FormField label="Status">
              <Select value={input.isActive ? "active" : "inactive"} onChange={event => update("isActive", event.target.value === "active")}>
              <option value="active">Active</option><option value="inactive">Inactive</option>
            </Select>
            </FormField>
            <FormField label="Scheduling mode">
              <Select value={schedulingMode} onChange={event => changeMode(Number(event.target.value))}>
              {schedulingModes.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select>
            </FormField>
            <FormField className="sm:col-span-2" label="Description">
              <Input maxLength={500} value={input.description ?? ""}
              onChange={event => update("description", event.target.value)} />
            </FormField>
          </div>
        </section>
        {input.shiftType !== 4 ? <section className="space-y-3" aria-label="Working hours">
          <h3 className="text-sm font-semibold text-foreground">Working hours</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField label="Start time">
              <Input type="time" required value={input.startTime.slice(0, 5)} onChange={event => updateWorkingTime("startTime", event.target.value)} />
            </FormField>
            <FormField label="End time">
              <Input type="time" required value={input.endTime.slice(0, 5)} onChange={event => updateWorkingTime("endTime", event.target.value)} />
            </FormField>
            <FormField label="End day">
              <Select value={input.endDayOffset} onChange={event => update("endDayOffset", Number(event.target.value))}>
              <option value={0}>Same day</option><option value={1}>Next day</option>
            </Select>
            </FormField>
          </div>
        </section> : <section className="space-y-2" aria-label="Working segments">
          <h3 className="text-sm font-semibold text-foreground">Working segments</h3>
          <p className="text-xs text-muted-foreground">Add at least two non-overlapping segments in chronological order. Times use day offsets from the work date.</p>
          {segments.map((segment, index) => <div key={index} className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto] sm:items-end">
            <FormField label={<>Segment {index + 1} start day</>}>
              <Select value={segment.startDayOffset} onChange={event => updateSegment(index, { startDayOffset: Number(event.target.value) })}>
              <option value={0}>Day 0</option><option value={1}>Day 1</option><option value={2}>Day 2</option>
            </Select>
            </FormField>
            <FormField label={<>Segment {index + 1} start time</>}>
              <Input type="time" required value={segment.startTime.slice(0, 5)}
              onChange={event => updateSegment(index, { startTime: event.target.value })} />
            </FormField>
            <FormField label={<>Segment {index + 1} end day</>}>
              <Select value={segment.endDayOffset} onChange={event => updateSegment(index, { endDayOffset: Number(event.target.value) })}>
              <option value={0}>Day 0</option><option value={1}>Day 1</option><option value={2}>Day 2</option>
            </Select>
            </FormField>
            <FormField label={<>Segment {index + 1} end time</>}>
              <Input type="time" required value={segment.endTime.slice(0, 5)}
              onChange={event => updateSegment(index, { endTime: event.target.value })} />
            </FormField>
            <Button type="button" variant="outline" disabled={segments.length <= 2}
              onClick={() => update("segments", segments.filter((_, i) => i !== index))}>Remove</Button>
          </div>)}
          <Button type="button" variant="outline" onClick={() => update("segments", [...segments, { startDayOffset: 0, startTime: "13:00", endDayOffset: 0, endTime: "17:00" }])}>Add segment</Button>
        </section>}
        {schedulingMode !== 1 && <section className="space-y-3" aria-label="Flexible schedule">
          <h3 className="text-sm font-semibold text-foreground">Flexible schedule</h3>
          <p className="text-xs text-muted-foreground">Flexible settings are stored and validated for preview only; attendance capture and payroll are not applied here.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="Required net minutes">
              <Input type="number" min={1} max={1440} required value={flexible.requiredNetMinutes}
              onChange={event => updateFlexible({ requiredNetMinutes: Number(event.target.value) })} />
            </FormField>
            <FormField label="Earliest time-in">
              <Input type="time" required value={flexible.earliestTimeIn.slice(0, 5)}
              onChange={event => updateFlexible({ earliestTimeIn: event.target.value })} />
            </FormField>
            <FormField label="Latest time-in">
              <Input type="time" required value={flexible.latestTimeIn.slice(0, 5)}
              onChange={event => updateFlexible({ latestTimeIn: event.target.value })} />
            </FormField>
            <FormField label="Latest time-in day">
              <Select value={flexible.latestTimeInDayOffset ?? 0}
              onChange={event => updateFlexible({ latestTimeInDayOffset: Number(event.target.value) })}>
              <option value={0}>Work date</option><option value={1}>Next day</option>
            </Select>
            </FormField>
            <FormField label="Latest time-out">
              <Input type="time" required value={flexible.latestTimeOut.slice(0, 5)}
              onChange={event => updateFlexible({ latestTimeOut: event.target.value })} />
            </FormField>
            <FormField label="Latest time-out day">
              <Select value={flexible.latestTimeOutDayOffset ?? 0}
              onChange={event => updateFlexible({ latestTimeOutDayOffset: Number(event.target.value) })}>
              <option value={0}>Work date</option><option value={1}>Next day</option>
            </Select>
            </FormField>
            <FormField label="Core start (optional)">
              <Input type="time" value={flexible.coreStart?.slice(0, 5) ?? ""}
              onChange={event => updateFlexible({ coreStart: event.target.value || null })} />
            </FormField>
            {flexible.coreStart && <FormField label="Core start day">
              <Select value={flexible.coreStartDayOffset ?? 0}
              onChange={event => updateFlexible({ coreStartDayOffset: Number(event.target.value) })}>
              <option value={0}>Work date</option><option value={1}>Next day</option>
            </Select>
            </FormField>}
            <FormField label="Core end (optional)">
              <Input type="time" value={flexible.coreEnd?.slice(0, 5) ?? ""}
              onChange={event => updateFlexible({ coreEnd: event.target.value || null })} />
            </FormField>
            {flexible.coreEnd && <FormField label="Core end day">
              <Select value={flexible.coreEndDayOffset ?? 0}
              onChange={event => updateFlexible({ coreEndDayOffset: Number(event.target.value) })}>
              <option value={0}>Work date</option><option value={1}>Next day</option>
            </Select>
            </FormField>}
            <FormField label="Break rule">
              <Select value={flexible.breakRule} onChange={event => updateFlexible({ breakRule: Number(event.target.value) })}>
              {breakRules.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select>
            </FormField>
          </div>
          <p className="text-xs text-muted-foreground">
            Availability window {formatDuration(Math.max(0, minutesOf(flexible.latestTimeOut) +
              (flexible.latestTimeOutDayOffset ?? 0) * 1440 - minutesOf(flexible.earliestTimeIn)))} ·
            Required {formatDuration(flexible.requiredNetMinutes)}
            {schedulingMode === 2 ? " · Core hours apply when set" : " · Employee completes required duration"}
          </p>
        </section>}
        <section className="space-y-3" aria-label="Grace period and capture">
          <h3 className="text-sm font-semibold text-foreground">Grace period and capture</h3>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2"><Checkbox checked={grace.enabled}
              onChange={event => updateGrace({ enabled: event.target.checked, minutes: event.target.checked && grace.minutes === 0 ? 5 : grace.minutes })} />
              Enable grace period</label>
            <label className="flex items-center gap-2"><Checkbox checked={grace.startFromGrace} disabled={!grace.enabled}
              onChange={event => updateGrace({ startFromGrace: event.target.checked })} />
              Start counting lateness after the grace period</label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {grace.enabled && <FormField label="Grace minutes">
              <Input type="number" min={1} max={240} required value={grace.minutes}
              onChange={event => updateGrace({ minutes: Number(event.target.value) })} />
            </FormField>}
            <FormField label="Pre-shift capture minutes">
              <Input type="number" min={0} max={720} required value={grace.preCaptureMinutes}
              onChange={event => updateGrace({ preCaptureMinutes: Number(event.target.value) })} />
            </FormField>
            <FormField label="Post-shift capture minutes">
              <Input type="number" min={0} max={720} required value={grace.postCaptureMinutes}
              onChange={event => updateGrace({ postCaptureMinutes: Number(event.target.value) })} />
            </FormField>
          </div>
        </section>
        <section className="space-y-3" aria-label="Overtime settings">
          <h3 className="text-sm font-semibold text-foreground">Overtime settings</h3>
          <p className="text-xs text-muted-foreground">
            Leave a field blank to inherit company policy. A 0 maximum or application limit allows no overtime under that limit;
            a 0 minimum adds no shift minimum. Shift settings can only narrow company and statutory rules.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FormField label="Maximum application minutes">
              <Input type="number" min={0} max={1440} placeholder="Inherit"
              value={numberText(overtime.maximumApplicationMinutes)}
              onChange={event => updateOvertime({ maximumApplicationMinutes: numberOrNull(event.target.value) })} />
            </FormField>
            <FormField label="Maximum unpaid break minutes">
              <Input type="number" min={0} max={1439} placeholder="Inherit"
              value={numberText(overtime.maximumUnpaidBreakMinutes)}
              onChange={event => updateOvertime({ maximumUnpaidBreakMinutes: numberOrNull(event.target.value) })} />
            </FormField>
            <FormField label="Maximum daily overtime minutes">
              <Input type="number" min={0} max={1440} placeholder="Inherit"
              value={numberText(overtime.maximumDailyMinutes)}
              onChange={event => updateOvertime({ maximumDailyMinutes: numberOrNull(event.target.value) })} />
            </FormField>
            <FormField label="Minimum daily overtime minutes">
              <Input type="number" min={0} max={1440} placeholder="Inherit"
              value={numberText(overtime.minimumDailyMinutes)}
              onChange={event => updateOvertime({ minimumDailyMinutes: numberOrNull(event.target.value) })} />
            </FormField>
            <FormField label="Minimum application overtime minutes">
              <Input type="number" min={0} max={1440} placeholder="Inherit"
              value={numberText(overtime.minimumApplicationMinutes)}
              onChange={event => updateOvertime({ minimumApplicationMinutes: numberOrNull(event.target.value) })} />
            </FormField>
            <FormField label="Overtime before shift">
              <Select
              value={overtime.allowBeforeShift == null ? "" : String(overtime.allowBeforeShift)}
              onChange={event => updateOvertime({ allowBeforeShift: event.target.value === "" ? null : event.target.value === "true" })}>
              <option value="">Inherit policy</option><option value="true">Allow</option><option value="false">Disallow</option>
            </Select>
            </FormField>
            <FormField label="Overtime after shift">
              <Select
              value={overtime.allowAfterShift == null ? "" : String(overtime.allowAfterShift)}
              onChange={event => updateOvertime({ allowAfterShift: event.target.value === "" ? null : event.target.value === "true" })}>
              <option value="">Inherit policy</option><option value="true">Allow</option><option value="false">Disallow</option>
            </Select>
            </FormField>
            <FormField label="Auto break threshold minutes">
              <Input type="number" min={0} max={1440} placeholder="Inherit"
              value={numberText(overtime.autoBreakThresholdMinutes)}
              onChange={event => updateOvertime({ autoBreakThresholdMinutes: numberOrNull(event.target.value) })} />
            </FormField>
            <FormField label="Auto break deduction minutes">
              <Input type="number" min={0} max={1440} placeholder="Inherit"
              value={numberText(overtime.autoBreakDeductionMinutes)}
              onChange={event => updateOvertime({ autoBreakDeductionMinutes: numberOrNull(event.target.value) })} />
            </FormField>
          </div>
          <p className="text-xs text-muted-foreground">
            Auto break requires a threshold above 0 with a smaller positive deduction; 0 or blank disables it.
            Overtime uses the company engine and never deducts auto breaks twice.
          </p>
        </section>
        <section className="space-y-3" aria-label="Night differential">
          <h3 className="text-sm font-semibold text-foreground">Night differential</h3>
          <p className="text-xs text-muted-foreground">
            Configure optional early and late windows by day offset from the work date. Enabled windows cannot overlap or double count.
            Premium calculation is not applied here.
          </p>
          {nightDifferential.map(window => {
            const label = nightLabel(window.kind)
            return <div key={window.kind} className="space-y-3 rounded-lg border border-border p-3">
              <label className="flex items-center gap-2"><Checkbox checked={window.enabled}
                onChange={event => updateNight(window.kind, { enabled: event.target.checked })} />
                Enable {label.toLowerCase()} night differential</label>
              {window.enabled && <div className="grid gap-2 sm:grid-cols-4">
                <FormField label={<>{label} start day</>}>
                  <Select value={window.startDayOffset}
                  onChange={event => updateNight(window.kind, { startDayOffset: Number(event.target.value) })}>
                  {[0, 1, 2].map(offset => <option key={offset} value={offset}>{dayOffsetLabel(offset)}</option>)}
                </Select>
                </FormField>
                <FormField label={<>{label} start time</>}>
                  <Input type="time" required value={window.startTime.slice(0, 5)}
                  onChange={event => updateNight(window.kind, { startTime: event.target.value })} />
                </FormField>
                <FormField label={<>{label} end day</>}>
                  <Select value={window.endDayOffset}
                  onChange={event => updateNight(window.kind, { endDayOffset: Number(event.target.value) })}>
                  {[0, 1, 2].map(offset => <option key={offset} value={offset}>{dayOffsetLabel(offset)}</option>)}
                </Select>
                </FormField>
                <FormField label={<>{label} end time</>}>
                  <Input type="time" required value={window.endTime.slice(0, 5)}
                  onChange={event => updateNight(window.kind, { endTime: event.target.value })} />
                </FormField>
              </div>}
            </div>
          })}
        </section>
        <section className="rounded-lg border border-border bg-muted/40 px-4 py-3" aria-label="Duration preview">
          <h3 className="text-sm font-semibold text-foreground">Duration preview</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Gross {formatDuration(duration.gross)} · Breaks {formatDuration(duration.breakMinutes)} ({formatDuration(duration.unpaid)} unpaid) · Net {formatDuration(duration.net)}
          </p>
        </section>
        <section className="space-y-2" aria-label="Shift breaks">
          <h3 className="text-sm font-semibold text-foreground">Shift breaks</h3>
          <p className="text-sm text-muted-foreground">{input.shiftType === 4
            ? "Enter each break in minutes from the first segment start. Breaks must fall inside a working segment."
            : "Enter each break in minutes from shift start."}</p>
          {input.breaks.map((item, index) => <div key={index} className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-2">
            <FormField label="Start minute">
              <Input type="number" min={0} max={1438} required value={item.startMinute} onChange={event =>
              update("breaks", input.breaks.map((row, i) => i === index ? { ...row, startMinute: Number(event.target.value) } : row))} />
            </FormField>
            <FormField label="End minute">
              <Input type="number" min={1} max={1439} required value={item.endMinute} onChange={event =>
              update("breaks", input.breaks.map((row, i) => i === index ? { ...row, endMinute: Number(event.target.value) } : row))} />
            </FormField>
            <FormField label="Type">
              <Select value={item.isPaid ? "paid" : "unpaid"} onChange={event =>
              update("breaks", input.breaks.map((row, i) => i === index ? { ...row, isPaid: event.target.value === "paid" } : row))}>
              <option value="unpaid">Unpaid</option><option value="paid">Paid</option></Select>
            </FormField>
            <Button type="button" variant="outline" onClick={() => update("breaks", input.breaks.filter((_, i) => i !== index))}>Remove</Button>
          </div>)}
          <Button type="button" variant="outline" onClick={() => update("breaks", [...input.breaks, { startMinute: 0, endMinute: 15, isPaid: false }])}>Add break</Button>
        </section>
      </fieldset>
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={busy}>Save shift</Button>
      </DialogActions>
    </form>
  </Dialog>
}

function ShiftPreview({ company, shift, close }: { company: string; shift: Shift; close: () => void }) {
  const [date, setDate] = useState("")
  const [result, setResult] = useState<ResolvedShift>()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function resolve(event: FormEvent) {
    event.preventDefault()
    setError("")
    setBusy(true)
    setResult(undefined)
    try { setResult(await schedulingApi.resolveShift(company, shift.id, date)) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to resolve shift.") }
    finally { setBusy(false) }
  }
  const segments = shift.segments ?? []
  return <Dialog title={shift.name} onClose={close}>
    <div className="space-y-4">
      <p>{shift.code} · {typeLabel(shift.shiftType)} · Version {shift.version} · {shift.startTime.slice(0, 5)} to {shift.endTime.slice(0, 5)}
        {shift.endDayOffset === 1 ? " next day" : ""}</p>
      {shift.description && <p className="text-sm text-muted-foreground">{shift.description}</p>}
      <p className="text-sm">Scheduling mode: {modeLabel(shift.schedulingMode)}</p>
      {shift.gracePeriod?.enabled && <p className="text-sm">
        Grace {shift.gracePeriod.minutes} minutes · Lateness beyond grace starts at {shift.gracePeriod.startFromGrace ? "the grace-period end" : "the scheduled start"} · Capture {shift.gracePeriod.preCaptureMinutes} minutes before and {shift.gracePeriod.postCaptureMinutes} minutes after
      </p>}
      {shift.flexible && <p className="text-sm">
        Flexible window {shift.flexible.earliestTimeIn.slice(0, 5)} to {shift.flexible.latestTimeOut.slice(0, 5)}
        {shift.flexible.latestTimeOutDayOffset === 1 ? " next day" : ""} · Time-in by {shift.flexible.latestTimeIn.slice(0, 5)}
        {shift.flexible.latestTimeInDayOffset === 1 ? " next day" : ""} · {formatDuration(shift.flexible.requiredNetMinutes)} required · {breakRuleLabel(shift.flexible.breakRule)}
        {shift.flexible.coreStart && shift.flexible.coreEnd && <>
          {" · Core "}{shift.flexible.coreStart.slice(0, 5)}{shift.flexible.coreStartDayOffset === 1 ? " next day" : ""}
          {" to "}{shift.flexible.coreEnd.slice(0, 5)}{shift.flexible.coreEndDayOffset === 1 ? " next day" : ""}
        </>}
      </p>}
      {hasOvertimeValues(shift.overtime) && <p className="text-sm">
        Overtime overrides: {overtimeSummary(shift.overtime!)}
      </p>}
      {shift.nightDifferential?.some(item => item.enabled) && <div>
        <p className="text-sm font-medium">Night differential windows</p>
        <ul className="text-sm">{shift.nightDifferential.filter(item => item.enabled).map(item =>
          <li key={item.kind}>{nightLabel(item.kind)}: {dayOffsetLabel(item.startDayOffset)} {item.startTime.slice(0, 5)} to {dayOffsetLabel(item.endDayOffset)} {item.endTime.slice(0, 5)}</li>)}</ul>
      </div>}
      <p className="text-sm">Gross {formatDuration(shift.grossMinutes)} · Break {formatDuration(shift.breakMinutes)} · Net {shift.expectedMinutes} expected minutes</p>
      {segments.length > 0 && <div>
        <p className="text-sm font-medium">Working segments</p>
        <ul className="text-sm">{segments.map(segment => <li key={`${segment.startDayOffset}-${segment.startTime}-${segment.endDayOffset}-${segment.endTime}`}>
          Day {segment.startDayOffset} {segment.startTime.slice(0, 5)} to Day {segment.endDayOffset} {segment.endTime.slice(0, 5)}
        </li>)}</ul>
      </div>}
      {shift.breaks.length > 0 && <div>
        <p className="text-sm font-medium">Breaks</p>
        <ul>{shift.breaks.map(item => <li key={item.startMinute}>
          Minutes {item.startMinute} to {item.endMinute} · {item.isPaid ? "Paid" : "Unpaid"}
        </li>)}</ul>
      </div>}
      <form onSubmit={resolve} className="flex items-end gap-2">
        <FormField label="Work date">
          <Input required type="date" value={date} onChange={event => { setDate(event.target.value); setResult(undefined) }} />
        </FormField>
        <Button type="submit" disabled={busy}>Preview date</Button>
      </form>
      {error && <Alert variant="destructive">{error}</Alert>}
      {result && <div><p>{result.timeZoneId} · {result.expectedMinutes} expected minutes</p>
        <p>{result.interval.start} to {result.interval.end}</p>
        {result.schedulingMode && result.schedulingMode !== 1 && <p>Mode: {modeLabel(result.schedulingMode)}</p>}
        {result.flexible && <p>
          Flexible window {clock(result.flexible.earliestTimeIn)} to {clock(result.flexible.latestTimeOut)} · Time-in by {clock(result.flexible.latestTimeIn)} · {formatDuration(result.flexible.requiredNetMinutes)} required · {breakRuleLabel(result.flexible.breakRule)}
          {result.flexible.coreStart && result.flexible.coreEnd ? ` · Core ${clock(result.flexible.coreStart)} to ${clock(result.flexible.coreEnd)}` : ""}
        </p>}
        {result.gracePeriod?.enabled && <p>
          Grace {result.gracePeriod.minutes} minutes · Capture {clock(result.gracePeriod.captureStart)} to {clock(result.gracePeriod.captureEnd)}
          {result.gracePeriod.graceUntil ? ` · Grace until ${clock(result.gracePeriod.graceUntil)}` : ""}
        </p>}
        {hasOvertimeValues(result.overtime) && <p>Overtime overrides: {overtimeSummary(result.overtime!)}</p>}
        {result.nightDifferentialWindows?.map(item => <p key={item.kind}>
          {nightLabel(item.kind)} night differential {item.interval.start} to {item.interval.end}
        </p>)}
        {result.breaks?.length ? result.breaks.map(item => <p key={item.interval.start}>
          {item.isSegmentGap ? "Split gap" : item.isPaid ? "Paid break" : "Unpaid break"} {item.interval.start} to {item.interval.end}
        </p>) : result.unpaidBreaks.map(item => <p key={item.start}>Unpaid break {item.start} to {item.end}</p>)}</div>}
    </div>
  </Dialog>
}

function CompanyShifts({ company, write }: { company: string; write: boolean }) {
  const [editor, setEditor] = useState<Shift | "new">()
  const [preview, setPreview] = useState<Shift>()
  const client = useQueryClient()
  const list = useQuery({ queryKey: ["scheduling", company, "shifts"], retry: false,
    queryFn: ({ signal }) => schedulingApi.shifts(company, signal) })
  return <>
    <DirectorySurface title="Company shifts" toolbar={write && <Button onClick={() => setEditor("new")}>New shift</Button>}>
      {list.isPending ? <LoadingState rows={3}>Loading shifts…</LoadingState>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : !list.data.length ? <div className="p-4"><EmptyState title="No shifts configured." /></div>
        : <DirectoryRows label="Shifts" rows={list.data} columns={[
          { key: "name", label: "Shift", primary: true, cell: row => row.name },
          { key: "code", label: "Code", cell: row => row.code },
          { key: "type", label: "Type", cell: row => typeLabel(row.shiftType) + (row.schedulingMode && row.schedulingMode !== 1 ? ` · ${modeLabel(row.schedulingMode)}` : "") },
          { key: "time", label: "Local time", cell: row => row.startTime.slice(0, 5) + " to " + row.endTime.slice(0, 5) + (row.endDayOffset ? " next day" : "") },
          { key: "minutes", label: "Expected minutes", cell: row => row.expectedMinutes },
          { key: "status", label: "Status", cell: row => row.isActive ? "Active" : "Inactive" },
          { key: "actions", label: "Actions", actions: true, cell: row => <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPreview(row)}>Details</Button>
            {write && <Button variant="outline" size="sm" onClick={() => setEditor(row)}>Edit</Button>}
          </div> },
        ]} />}
    </DirectorySurface>
    {editor && <ShiftEditor company={company} shift={editor === "new" ? undefined : editor} close={() => setEditor(undefined)}
      saved={() => { setEditor(undefined); void client.invalidateQueries({ queryKey: ["scheduling", company, "shifts"] }) }} />}
    {preview && <ShiftPreview company={company} shift={preview} close={() => setPreview(undefined)} />}
  </>
}

export default function ShiftDefinitionsPage() {
  const { company, writeCompany, generation } = useSchedulingCompany()
  const manage = usePermission("scheduling.shifts.manage")
  return <div className="space-y-6">
    <PageHeader title="Shift Definitions" description="Configure company shift times, segments and breaks." />
    {company ? <CompanyShifts key={generation} company={company} write={manage && writeCompany === company} />
      : <Alert>Select a company to view its shifts.</Alert>}
  </div>
}
