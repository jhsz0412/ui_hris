import { FormField } from "@/components/ui/form-field"
import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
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
import { patternsApi, type Pattern, type PatternDay, type PatternPreview } from "./scheduling-api"
import { useSchedulingCompany } from "./use-scheduling-company"

type LineState = {
  choice: string
  lineName: string
  location: string
  workLocationId: string
  overrideEnabled: boolean
  startTime: string
  endTime: string
  endDayOffset: number
}
const emptyLine: LineState = {
  choice: "", lineName: "", location: "", workLocationId: "", overrideEnabled: false, startTime: "09:00", endTime: "17:00", endDayOffset: 0,
}
const asTime = (value: string) => value.length === 5 ? value + ":00" : value
const optionLabel = (value: string) => value.slice(0, 5)

function lineFromDay(day: PatternDay): LineState {
  return {
    choice: day.isRest ? "rest" : day.shiftRevisionId ?? "",
    lineName: day.lineName ?? "",
    location: day.location ?? "",
    workLocationId: day.workLocationId ?? "",
    overrideEnabled: !day.isRest && (day.startTimeOverride != null || day.endTimeOverride != null),
    startTime: day.startTimeOverride ? optionLabel(day.startTimeOverride) : "09:00",
    endTime: day.endTimeOverride ? optionLabel(day.endTimeOverride) : "17:00",
    endDayOffset: day.endDayOffsetOverride ?? 0,
  }
}

function lineSummary(day: PatternDay) {
  const label = day.isRest ? (day.lineName || "Rest day") : (day.lineName || "Shift")
  const location = day.location ? ` · ${day.location}` : ""
  const override = !day.isRest && day.startTimeOverride && day.endTimeOverride
    ? ` · Override ${optionLabel(day.startTimeOverride)} to ${optionLabel(day.endTimeOverride)}${day.endDayOffsetOverride === 1 ? " next day" : ""}`
    : ""
  return `Day ${day.dayNumber}: ${label}${location}${override}`
}

export function PatternEditor({ company, pattern, close, saved }: { company: string; pattern?: Pattern; close: () => void; saved: () => void }) {
  const [code, setCode] = useState(pattern?.code ?? "")
  const [name, setName] = useState(pattern?.name ?? "")
  const [description, setDescription] = useState(pattern?.description ?? "")
  const [kind, setKind] = useState(pattern?.kind ?? 1)
  const [length, setLength] = useState(pattern?.cycleLength ?? 7)
  const [active, setActive] = useState(pattern?.isActive ?? true)
  const [lines, setLines] = useState<Record<number, LineState>>(() =>
    Object.fromEntries(pattern?.days.map(day => [day.dayNumber, lineFromDay(day)]) ?? []))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const choices = useQuery({ queryKey: ["scheduling", company, "pattern-shifts"], retry: false,
    queryFn: ({ signal }) => patternsApi.shifts(company, signal) })
  const locations = useQuery({ queryKey: ["scheduling", company, "pattern-locations"], retry: false,
    queryFn: ({ signal }) => patternsApi.locations(company, signal) })

  function updateLine(day: number, patch: Partial<LineState>) {
    setLines(current => ({ ...current, [day]: { ...(current[day] ?? emptyLine), ...patch } }))
  }
  function chooseLine(day: number, value: string) {
    setLines(current => {
      const previous = current[day] ?? emptyLine
      const shift = choices.data?.find(item => item.revisionId === value)
      const allowed = value !== "rest" && (!shift || (shift.schedulingMode === 1 && shift.shiftType !== 4))
      return { ...current, [day]: { ...previous, choice: value, overrideEnabled: allowed ? previous.overrideEnabled : false } }
    })
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      await patternsApi.save(company, {
        code, name, description, kind, cycleLength: length, isActive: active, rowVersion: pattern?.rowVersion,
        days: Array.from({ length }, (_, i) => {
          const dayNumber = i + 1
          const line = lines[dayNumber] ?? emptyLine
          const isRest = line.choice === "rest"
          const hasOverride = !isRest && line.choice !== "" && line.overrideEnabled
          return {
            dayNumber, isRest, shiftRevisionId: !line.choice || isRest ? null : line.choice,
            lineName: line.lineName.trim() || null, location: line.location.trim() || null,
            ...(line.workLocationId ? { workLocationId: line.workLocationId } : {}),
            startTimeOverride: hasOverride ? asTime(line.startTime) : null,
            endTimeOverride: hasOverride ? asTime(line.endTime) : null,
            endDayOffsetOverride: hasOverride ? line.endDayOffset : null,
          }
        }),
      }, pattern?.id)
      saved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save schedule pattern.") }
    finally { setBusy(false) }
  }
  return <Dialog title={pattern ? "Edit schedule pattern" : "New schedule pattern"} size="lg" onClose={() => { if (!busy) close() }}>
    <form onSubmit={save} className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      {choices.error && <Alert variant="destructive">{choices.error.message}</Alert>}
      {locations.error && <Alert variant="destructive">Could not load company work locations. {locations.error.message}</Alert>}
      <fieldset className="space-y-4" disabled={busy}>
        <section className="space-y-3" aria-label="Pattern details">
          <h3 className="text-sm font-semibold text-foreground">Pattern details</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Code">
              <Input required maxLength={30} value={code} onChange={event => setCode(event.target.value)} />
            </FormField>
            <FormField label="Name">
              <Input required maxLength={100} value={name} onChange={event => setName(event.target.value)} />
            </FormField>
            <FormField label="Pattern type">
              <Select value={kind} onChange={event => { setKind(Number(event.target.value)); if (event.target.value === "1") setLength(7) }}>
              <option value={1}>Weekly</option><option value={2}>Rotating</option></Select>
            </FormField>
            <FormField label="Cycle days">
              <Input type="number" min={1} max={56} required disabled={kind === 1} value={length} onChange={event => setLength(Number(event.target.value))} />
            </FormField>
            <FormField label="Status">
              <Select value={active ? "active" : "inactive"} onChange={event => setActive(event.target.value === "active")}>
              <option value="active">Active</option><option value="inactive">Inactive</option></Select>
            </FormField>
            <FormField className="sm:col-span-2" label="Description">
              <Input maxLength={500} value={description} placeholder="Optional pattern notes"
              onChange={event => setDescription(event.target.value)} />
            </FormField>
          </div>
        </section>
        <section className="space-y-3" aria-label="Cycle lines">
          <h3 className="text-sm font-semibold text-foreground">Cycle lines</h3>
          <p className="text-xs text-muted-foreground">
            Give each day an optional line name and location. Fixed non-split shifts can use a day-specific time override.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {Array.from({ length: Math.max(0, Math.min(56, length)) }, (_, i) => i + 1).map(day => {
              const line = lines[day] ?? emptyLine
              const isRest = line.choice === "rest"
              const shift = choices.data?.find(item => item.revisionId === line.choice)
              const overrideAllowed = !shift || (shift.schedulingMode === 1 && shift.shiftType !== 4)
              return <fieldset key={day} className="min-w-0 space-y-3 rounded-lg border border-border p-3">
                <legend className="px-1 text-sm font-semibold text-foreground">Day {day}</legend>
                <FormField label="Shift or rest">
                  <SearchableSelect required value={line.choice}
                  onValueChange={nextValue => chooseLine(day, nextValue)} aria-label="Shift or rest"
                  placeholder="Choose shift or rest"
                  options={[
                    { value: "rest", label: "Rest day" },
                    ...(line.choice && line.choice !== "rest" && !choices.data?.some(shiftRow => shiftRow.revisionId === line.choice) ? [{ value: line.choice, label: "Keep previous shift revision" }] : []),
                    ...(choices.data?.map(shiftRow => ({ value: shiftRow.revisionId, label: `${shiftRow.code} · ${shiftRow.name}` })) ?? []),
                  ]} />
                </FormField>
                <div className="grid gap-2 sm:grid-cols-2">
                  <FormField label="Line name">
                    <Input maxLength={100} value={line.lineName} placeholder="Optional line name"
                    onChange={event => updateLine(day, { lineName: event.target.value })} />
                  </FormField>
                  <FormField label="Work location">
                    <SearchableSelect value={line.workLocationId} aria-label="Work location"
                    placeholder="Select a work location"
                    onValueChange={value => updateLine(day, { workLocationId: value, location: "" })}
                    options={[
                      ...(line.workLocationId && !locations.data?.some(item => item.id === line.workLocationId)
                        ? [{ value: line.workLocationId, label: line.location || "Previous work location" }] : []),
                      ...(locations.data?.map(item => ({ value: item.id, label: item.name })) ?? []),
                    ]} />
                  </FormField>
                  {!line.workLocationId && <FormField label="Location">
                    <Input maxLength={200} value={line.location} placeholder="Optional location label"
                    onChange={event => updateLine(day, { location: event.target.value })} />
                  </FormField>}
                </div>
                {shift && !line.overrideEnabled && <p className="text-sm">
                  {shift.flexible ? `Flexible: time in ${optionLabel(shift.flexible.earliestTimeIn)} to ${optionLabel(shift.flexible.latestTimeIn)}`
                    : `Work from ${optionLabel(shift.startTime)} to ${optionLabel(shift.endTime)}${shift.endDayOffset === 1 ? " next day" : ""}`}
                  {" · "}{shift.expectedMinutes} expected minutes
                </p>}
                {!isRest && <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={line.overrideEnabled} disabled={!overrideAllowed}
                      onChange={event => updateLine(day, { overrideEnabled: event.target.checked })} />
                    Override shift time</label>
                  {!overrideAllowed && <p className="text-xs text-muted-foreground">Time overrides apply only to fixed non-split shifts.</p>}
                  {line.overrideEnabled && overrideAllowed && <div className="grid gap-2 sm:grid-cols-3">
                    <FormField label="Start time">
                      <Input type="time" required value={line.startTime}
                      onChange={event => updateLine(day, { startTime: event.target.value })} />
                    </FormField>
                    <FormField label="End time">
                      <Input type="time" required value={line.endTime}
                      onChange={event => updateLine(day, { endTime: event.target.value })} />
                    </FormField>
                    <FormField label="End day">
                      <Select value={line.endDayOffset} onChange={event => updateLine(day, { endDayOffset: Number(event.target.value) })}>
                      <option value={0}>Same day</option><option value={1}>Next day</option></Select>
                    </FormField>
                  </div>}
                </div>}
              </fieldset>
            })}
          </div>
        </section>
      </fieldset>
      <DialogActions><Button type="button" variant="outline" onClick={close} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>Save pattern</Button></DialogActions>
    </form>
  </Dialog>
}

export function PatternPreview({ company, pattern, close }: { company: string; pattern: Pattern; close: () => void }) {
  const [rows, setRows] = useState<PatternPreview[]>([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError("")
    setRows([])
    try { setRows(await patternsApi.preview(company, pattern.id, String(form.get("anchor")), String(form.get("from")), String(form.get("to")))) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to preview pattern.") }
    finally { setBusy(false) }
  }
  return <Dialog title={pattern.name} size="lg" onClose={close}>
    <div className="space-y-4">
      <p>{pattern.code} · Version {pattern.version} · {pattern.cycleLength} days</p>
      {pattern.description && <p className="text-sm text-muted-foreground">{pattern.description}</p>}
      <ul className="space-y-1 text-sm">{pattern.days.map(day => <li key={day.dayNumber}>{lineSummary(day)}</li>)}</ul>
      <form className="grid gap-2 sm:grid-cols-3" onSubmit={submit}>
        <FormField label="Cycle day one"><Input required type="date" name="anchor" /></FormField>
        <FormField label="From"><Input required type="date" name="from" /></FormField>
        <FormField label="Through"><Input required type="date" name="to" /></FormField>
        <Button type="submit" disabled={busy}>Preview pattern</Button>
      </form>
      {error && <Alert variant="destructive">{error}</Alert>}
      {rows.length > 0 && <>
        <p className="text-sm">{rows.reduce((minutes, row) => minutes + (row.shift?.expectedMinutes ?? 0), 0)} total expected minutes</p>
        <DirectoryRows rows={rows.map(row => ({ ...row, id: row.workDate }))} label="Pattern preview" columns={[
        { key: "date", label: "Work date", primary: true, cell: row => row.workDate },
        { key: "day", label: "Cycle day", cell: row => row.cycleDay },
        { key: "shift", label: "Shift", cell: row => row.isRest ? (row.lineName || "Rest day") : row.shiftName },
        { key: "location", label: "Location", cell: row => row.location ?? "" },
        { key: "minutes", label: "Expected minutes", cell: row => row.shift?.expectedMinutes ?? 0 },
        { key: "time", label: "Local interval", cell: row => row.shift?.flexible
          ? `Flexible window ${row.shift.flexible.earliestTimeIn} to ${row.shift.flexible.latestTimeOut}`
          : row.shift ? row.shift.interval.start + " to " + row.shift.interval.end + (row.isTimeOverridden ? " (override)" : "") : "" },
      ]} /></>}
    </div>
  </Dialog>
}

function CompanyPatterns({ company, write }: { company: string; write: boolean }) {
  const [editor, setEditor] = useState<Pattern | "new">()
  const [preview, setPreview] = useState<Pattern>()
  const client = useQueryClient()
  const key = ["scheduling", company, "patterns"]
  const list = useQuery({ queryKey: key, retry: false, queryFn: ({ signal }) => patternsApi.list(company, signal) })
  return <>
    <DirectorySurface title="Company patterns" toolbar={write && <Button onClick={() => setEditor("new")}>New pattern</Button>}>
      {list.isPending ? <LoadingState rows={3}>Loading patterns…</LoadingState> : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : !list.data.length ? <div className="p-4"><EmptyState title="No schedule patterns." /></div> : <DirectoryRows label="Schedule patterns" rows={list.data} columns={[
          { key: "name", label: "Pattern", sortValue: row => row.name, primary: true, cell: row => row.name },
          { key: "cycle", label: "Cycle days", sortValue: row => row.cycleLength, cell: row => row.cycleLength },
          { key: "version", label: "Version", cell: row => row.version },
          { key: "status", label: "Status", cell: row => row.isActive ? "Active" : "Inactive" },
          { key: "actions", label: "Actions", actions: true, cell: row => <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPreview(row)}>Details</Button>
            {write && <Button variant="outline" size="sm" onClick={() => setEditor(row)}>Edit</Button>}
          </div> },
        ]} />}
    </DirectorySurface>
    {editor && <PatternEditor company={company} pattern={editor === "new" ? undefined : editor} close={() => setEditor(undefined)}
      saved={() => { setEditor(undefined); void client.invalidateQueries({ queryKey: key }) }} />}
    {preview && <PatternPreview company={company} pattern={preview} close={() => setPreview(undefined)} />}
  </>
}

export default function SchedulePatternsPage() {
  const { company, writeCompany, generation } = useSchedulingCompany()
  const manage = usePermission("scheduling.patterns.manage")
  return <div className="space-y-6">
    <PageHeader title="Schedule Patterns" description="Create weekly and rotating cycles with shifts and rest days." />
    {company ? <CompanyPatterns key={generation} company={company} write={manage && writeCompany === company} />
      : <Alert>Select a company to view its schedule patterns.</Alert>}
  </div>
}
