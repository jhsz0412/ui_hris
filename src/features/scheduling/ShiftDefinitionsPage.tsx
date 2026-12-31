import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { schedulingApi, type ResolvedShift, type Shift, type ShiftInput, type ShiftSegmentInput } from "./scheduling-api"
import { useSchedulingCompany } from "./use-scheduling-company"

const shiftTypes = [
  { value: 1, label: "Day" },
  { value: 2, label: "Mid" },
  { value: 3, label: "Night" },
  { value: 4, label: "Split" },
  { value: 5, label: "Flexible" },
]
const typeLabel = (value?: number) => shiftTypes.find(item => item.value === value)?.label ?? "Day"
const defaults: ShiftInput = {
  code: "", name: "", description: "", shiftType: 1, startTime: "09:00", endTime: "17:00",
  endDayOffset: 0, isActive: true, breaks: [], segments: [],
}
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
  const initial = shift ? { ...defaults, ...shift } : defaults
  const [input, setInput] = useState<ShiftInput>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const duration = calculateShiftMinutes(input)
  const segments = input.segments ?? []
  function update<K extends keyof ShiftInput>(key: K, value: ShiftInput[K]) {
    setInput(current => ({ ...current, [key]: value }))
  }
  function updateSegment(index: number, patch: Partial<ShiftSegmentInput>) {
    update("segments", segments.map((row, i) => i === index ? { ...row, ...patch } : row))
  }
  function changeType(value: number) {
    update("shiftType", value)
    if (value === 4 && segments.length < 2) update("segments", defaultSegments)
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      const split = input.shiftType === 4
      const ordered = [...segments].sort((a, b) =>
        a.startDayOffset * 1440 + minutesOf(a.startTime) - (b.startDayOffset * 1440 + minutesOf(b.startTime)))
      const body: ShiftInput = {
        ...input,
        description: input.description ?? "",
        shiftType: input.shiftType ?? 1,
        startTime: split && ordered.length ? asTime(ordered[0].startTime) : asTime(input.startTime),
        endTime: split && ordered.length ? asTime(ordered[ordered.length - 1].endTime) : asTime(input.endTime),
        endDayOffset: split && ordered.length ? ordered[ordered.length - 1].endDayOffset : input.endDayOffset,
        segments: split ? segments.map(item => ({ ...item, startTime: asTime(item.startTime), endTime: asTime(item.endTime) })) : undefined,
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
            <label>Code<Input maxLength={30} required value={input.code} onChange={event => update("code", event.target.value)} /></label>
            <label>Name<Input maxLength={100} required value={input.name} onChange={event => update("name", event.target.value)} /></label>
            <label>Shift type<Select value={input.shiftType ?? 1} onChange={event => changeType(Number(event.target.value))}>
              {shiftTypes.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
            </Select></label>
            <label>Status<Select value={input.isActive ? "active" : "inactive"} onChange={event => update("isActive", event.target.value === "active")}>
              <option value="active">Active</option><option value="inactive">Inactive</option>
            </Select></label>
            <label className="sm:col-span-2">Description<Input maxLength={500} value={input.description ?? ""}
              onChange={event => update("description", event.target.value)} /></label>
          </div>
        </section>
        {input.shiftType !== 4 ? <section className="space-y-3" aria-label="Working hours">
          <h3 className="text-sm font-semibold text-foreground">Working hours</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <label>Start time<Input type="time" required value={input.startTime.slice(0, 5)} onChange={event => update("startTime", event.target.value)} /></label>
            <label>End time<Input type="time" required value={input.endTime.slice(0, 5)} onChange={event => update("endTime", event.target.value)} /></label>
            <label>End day<Select value={input.endDayOffset} onChange={event => update("endDayOffset", Number(event.target.value))}>
              <option value={0}>Same day</option><option value={1}>Next day</option>
            </Select></label>
          </div>
        </section> : <section className="space-y-2" aria-label="Working segments">
          <h3 className="text-sm font-semibold text-foreground">Working segments</h3>
          <p className="text-xs text-muted-foreground">Add at least two non-overlapping segments in chronological order. Times use day offsets from the work date.</p>
          {segments.map((segment, index) => <div key={index} className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto] sm:items-end">
            <label>Segment {index + 1} start day<Select value={segment.startDayOffset} onChange={event => updateSegment(index, { startDayOffset: Number(event.target.value) })}>
              <option value={0}>Day 0</option><option value={1}>Day 1</option><option value={2}>Day 2</option>
            </Select></label>
            <label>Segment {index + 1} start time<Input type="time" required value={segment.startTime.slice(0, 5)}
              onChange={event => updateSegment(index, { startTime: event.target.value })} /></label>
            <label>Segment {index + 1} end day<Select value={segment.endDayOffset} onChange={event => updateSegment(index, { endDayOffset: Number(event.target.value) })}>
              <option value={0}>Day 0</option><option value={1}>Day 1</option><option value={2}>Day 2</option>
            </Select></label>
            <label>Segment {index + 1} end time<Input type="time" required value={segment.endTime.slice(0, 5)}
              onChange={event => updateSegment(index, { endTime: event.target.value })} /></label>
            <Button type="button" variant="outline" disabled={segments.length <= 2}
              onClick={() => update("segments", segments.filter((_, i) => i !== index))}>Remove</Button>
          </div>)}
          <Button type="button" variant="outline" onClick={() => update("segments", [...segments, { startDayOffset: 0, startTime: "13:00", endDayOffset: 0, endTime: "17:00" }])}>Add segment</Button>
        </section>}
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
            <label>Start minute<Input type="number" min={0} max={1438} required value={item.startMinute} onChange={event =>
              update("breaks", input.breaks.map((row, i) => i === index ? { ...row, startMinute: Number(event.target.value) } : row))} /></label>
            <label>End minute<Input type="number" min={1} max={1439} required value={item.endMinute} onChange={event =>
              update("breaks", input.breaks.map((row, i) => i === index ? { ...row, endMinute: Number(event.target.value) } : row))} /></label>
            <label>Type<Select value={item.isPaid ? "paid" : "unpaid"} onChange={event =>
              update("breaks", input.breaks.map((row, i) => i === index ? { ...row, isPaid: event.target.value === "paid" } : row))}>
              <option value="unpaid">Unpaid</option><option value="paid">Paid</option></Select></label>
            <Button type="button" variant="outline" onClick={() => update("breaks", input.breaks.filter((_, i) => i !== index))}>Remove</Button>
          </div>)}
          <Button type="button" variant="outline" onClick={() => update("breaks", [...input.breaks, { startMinute: 0, endMinute: 15, isPaid: false }])}>Add break</Button>
        </section>
      </fieldset>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={busy}>Save shift</Button>
      </div>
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
        <label>Work date<Input required type="date" value={date} onChange={event => { setDate(event.target.value); setResult(undefined) }} /></label>
        <Button type="submit" disabled={busy}>Preview date</Button>
      </form>
      {error && <Alert variant="destructive">{error}</Alert>}
      {result && <div><p>{result.timeZoneId} · {result.expectedMinutes} expected minutes</p>
        <p>{result.interval.start} to {result.interval.end}</p>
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
      {list.isPending ? <p className="p-4" role="status">Loading shifts…</p>
        : list.error ? <Alert variant="destructive">{list.error.message}</Alert>
        : !list.data.length ? <p className="p-4">No shifts configured.</p>
        : <DirectoryRows label="Shifts" rows={list.data} columns={[
          { key: "name", label: "Shift", primary: true, cell: row => row.name },
          { key: "code", label: "Code", cell: row => row.code },
          { key: "type", label: "Type", cell: row => typeLabel(row.shiftType) },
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
  return <div className="space-y-5">
    <PageHeader title="Shift Definitions" description="Configure company shift times, segments and breaks." />
    {company ? <CompanyShifts key={generation} company={company} write={manage && writeCompany === company} />
      : <Alert>Select a company to view its shifts.</Alert>}
  </div>
}
