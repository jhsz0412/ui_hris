import { useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { DirectoryRows } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { SearchableMultiSelect, SearchableSelect } from "@/components/ui/searchable-select"
import { ReconciliationRows } from "./ScheduleDayRows"
import { changesApi, type ChangeInput, type ChangeOptions, type ChangePreview, type ScheduleChange, type ScheduleDay } from "./scheduling-api"

const clock = (value?: string | null) => value?.slice(11, 16) ?? ""
const dateLabel = (date: string) => new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(new Date(date))
const scheduleLabel = (day: ScheduleDay) => day.status === 3 ? day.holidayName ?? "Holiday" : day.status === 2 ? "Rest day"
  : day.status === 1 ? `${day.shiftName} · ${clock(day.startsAt)} to ${clock(day.endsAt)}${day.isOvernight ? " next day" : ""} · ${day.expectedMinutes} min`
  : "Missing schedule"

export function BatchScheduleChangeForm({ company, options, draft, close, saved }: {
  company: string; options: ChangeOptions; draft?: ScheduleChange; close: () => void; saved: (id: string) => void
}) {
  const original = draft?.lines ?? (draft ? [{ workDate: draft.workDate, originalRevisionId: draft.originalRevisionId,
    shiftRevisionId: draft.proposedShiftRevisionId, remarks: "" }] : [])
  const [employee, setEmployee] = useState(draft?.employeeId ?? options.employeeId ?? "")
  const [from, setFrom] = useState(original[0]?.workDate ?? "")
  const [to, setTo] = useState(original.at(-1)?.workDate ?? "")
  const [reason, setReason] = useState(draft?.reason ?? "")
  const [days, setDays] = useState<ScheduleDay[]>([])
  const [values, setValues] = useState(() => Object.fromEntries(original.map(line =>
    [line.workDate, { shift: line.shiftRevisionId ?? "rest", remarks: line.remarks ?? "" }])))
  const [files, setFiles] = useState(draft?.evidence?.map(file => file.versionId) ?? [])
  const [preview, setPreview] = useState<ChangePreview>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const evidence = useQuery({
    queryKey: ["scheduling", company, "change-files", employee], retry: false, enabled: !!employee,
    queryFn: ({ signal }) => changesApi.evidence(company, employee, signal),
  })

  function resetDays() { setDays([]); setPreview(undefined) }
  function setValue(date: string, patch: Partial<{ shift: string; remarks: string }>) {
    setValues(current => ({ ...current, [date]: { shift: current[date]?.shift ?? "", remarks: current[date]?.remarks ?? "", ...patch } }))
    setPreview(undefined)
  }
  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError("")
    try { await work() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to prepare the change.") }
    finally { setBusy(false) }
  }
  function load() {
    resetDays()
    void run(async () => setDays(await changesApi.current(company, employee, from, to)))
  }
  const lines = days.filter(day => day.revisionId && values[day.workDate]?.shift).map(day => ({
    workDate: day.workDate, originalRevisionId: day.revisionId!,
    shiftRevisionId: values[day.workDate].shift === "rest" ? null : values[day.workDate].shift,
    remarks: values[day.workDate].remarks,
  }))
  function body(): ChangeInput {
    return { employeeId: employee || null, ...lines[0], lines, isRest: lines[0].shiftRevisionId == null, reason,
      rowVersion: draft?.rowVersion, authorizeHolidayWork: false,
      evidence: evidence.data?.filter(file => files.includes(file.versionId)).map(({ documentId, versionId }) => ({ documentId, versionId })) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lines.length && preview) void run(async () => saved((await changesApi.save(company, body(), draft?.id)).id))
  }

  return <Dialog title={draft ? "Edit schedule change" : "New schedule change"} size="xl" onClose={() => { if (!busy) close() }}>
    <form className="space-y-4" onSubmit={submit}>
      {error && <Alert variant="destructive">{error}</Alert>}
      <fieldset disabled={busy} className="space-y-3">
        {!!options.employees.length && <label>Employee<SearchableSelect aria-label="Employee" value={employee}
          disabled={!!draft} onValueChange={value => { setEmployee(value); setValues({}); setFiles([]); resetDays() }}
          options={options.employees.map(item => ({ value: item.id, label: `${item.name} · ${item.number}` }))} /></label>}
        <div className="grid items-end gap-2 sm:grid-cols-3">
          <label>From date<Input required type="date" min={options.localToday} value={from}
            onChange={event => { setFrom(event.target.value); resetDays() }} /></label>
          <label>Through date<Input required type="date" min={from} value={to}
            onChange={event => { setTo(event.target.value); resetDays() }} /></label>
          <Button variant="outline" type="button" disabled={!employee || !from || to < from} onClick={load}>Load work dates</Button>
        </div>
        {!!days.length && <DirectoryRows label="Schedule change lines" rows={days.map(day => ({ ...day, id: day.workDate }))} columns={[
          { key: "date", label: "Work date", primary: true, cell: day => `${day.workDate} · ${dateLabel(day.workDate)}` },
          { key: "current", label: "Current shift", cell: day => scheduleLabel(day) },
          { key: "replacement", label: "New shift", cell: day => <SearchableSelect
            aria-label={`New shift for ${day.workDate}`} placeholder="Keep current" value={values[day.workDate]?.shift ?? ""}
            disabled={!day.revisionId} onValueChange={shift => setValue(day.workDate, { shift })}
            options={[{ value: "rest", label: "Rest day" }, ...options.shifts.map(shift =>
              ({ value: shift.revisionId, label: `${shift.name} · ${shift.startTime.slice(0, 5)} to ${shift.endTime.slice(0, 5)} · ${shift.expectedMinutes} min` }))]} /> },
          { key: "remarks", label: "Remarks", cell: day => <Input aria-label={`Remarks for ${day.workDate}`}
            disabled={!values[day.workDate]?.shift} maxLength={500} value={values[day.workDate]?.remarks ?? ""}
            onChange={event => setValue(day.workDate, { remarks: event.target.value })} /> },
        ]} />}
        <label>Reason<Input required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
        <label>Supporting files<SearchableMultiSelect aria-label="Supporting files" value={files} onValueChange={setFiles}
          placeholder="Select Employee Files versions" options={(evidence.data ?? draft?.evidence ?? []).map(file =>
            ({ value: file.versionId, label: file.name }))} /></label>
        {preview && <>
          <ul className="space-y-1 text-sm" aria-label="Proposed schedules">
            {(preview.lines ?? []).map(line => <li key={line.proposed.workDate}>
              {line.proposed.workDate} · {scheduleLabel(line.proposed)}
            </li>)}
          </ul>
          <ReconciliationRows items={preview.reconciliation} />
        </>}
      </fieldset>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={close}>Close</Button>
        <Button type="button" variant="outline" disabled={busy || !lines.length} onClick={() => {
          void run(async () => setPreview(await changesApi.preview(company, body(), false)))
        }}>Preview changes</Button>
        <Button type="submit" disabled={busy || !preview || !reason.trim() || files.length > 3}>Save draft</Button>
      </div>
    </form>
  </Dialog>
}
