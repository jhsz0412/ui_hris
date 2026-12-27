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
import { schedulingApi, type ResolvedShift, type Shift, type ShiftInput } from "./scheduling-api"
import { useSchedulingCompany } from "./use-scheduling-company"

const defaults: ShiftInput = { code: "", name: "", startTime: "09:00", endTime: "17:00", endDayOffset: 0, isActive: true, breaks: [] }
const asTime = (value: string) => value.length === 5 ? value + ":00" : value

export function ShiftEditor({ company, shift, close, saved }: {
  company: string; shift?: Shift; close: () => void; saved: () => void
}) {
  const [input, setInput] = useState<ShiftInput>(shift ?? defaults)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  function update<K extends keyof ShiftInput>(key: K, value: ShiftInput[K]) {
    setInput(current => ({ ...current, [key]: value }))
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      await schedulingApi.saveShift(company, { ...input, startTime: asTime(input.startTime), endTime: asTime(input.endTime) }, shift?.id)
      saved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save shift.") }
    finally { setBusy(false) }
  }
  return <Dialog title={shift ? "Edit shift" : "New shift"} size="lg" onClose={() => { if (!busy) close() }}>
    <form onSubmit={save} className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      <fieldset disabled={busy} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Code<Input maxLength={30} required value={input.code} onChange={event => update("code", event.target.value)} /></label>
          <label>Name<Input maxLength={100} required value={input.name} onChange={event => update("name", event.target.value)} /></label>
          <label>Start time<Input type="time" required value={input.startTime.slice(0, 5)} onChange={event => update("startTime", event.target.value)} /></label>
          <label>End time<Input type="time" required value={input.endTime.slice(0, 5)} onChange={event => update("endTime", event.target.value)} /></label>
          <label>End day<Select value={input.endDayOffset} onChange={event => update("endDayOffset", Number(event.target.value))}>
            <option value={0}>Same day</option><option value={1}>Next day</option>
          </Select></label>
          <label>Status<Select value={input.isActive ? "active" : "inactive"} onChange={event => update("isActive", event.target.value === "active")}>
            <option value="active">Active</option><option value="inactive">Inactive</option>
          </Select></label>
        </div>
        <section className="space-y-2" aria-label="Shift breaks">
          <p className="text-sm text-muted-foreground">Enter each break in minutes from shift start.</p>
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
  return <Dialog title={shift.name} onClose={close}>
    <div className="space-y-4">
      <p>{shift.code} · Version {shift.version} · {shift.startTime.slice(0, 5)} to {shift.endTime.slice(0, 5)}
        {shift.endDayOffset === 1 ? " next day" : ""} · {shift.expectedMinutes} expected minutes</p>
      {shift.breaks.length > 0 && <ul>{shift.breaks.map(item => <li key={item.startMinute}>
        Minutes {item.startMinute} to {item.endMinute} · {item.isPaid ? "Paid" : "Unpaid"}
      </li>)}</ul>}
      <form onSubmit={resolve} className="flex items-end gap-2">
        <label>Work date<Input required type="date" value={date} onChange={event => { setDate(event.target.value); setResult(undefined) }} /></label>
        <Button type="submit" disabled={busy}>Preview date</Button>
      </form>
      {error && <Alert variant="destructive">{error}</Alert>}
      {result && <div><p>{result.timeZoneId} · {result.expectedMinutes} expected minutes</p>
        <p>{result.interval.start} to {result.interval.end}</p>
        {result.unpaidBreaks.map(item => <p key={item.start}>Unpaid break {item.start} to {item.end}</p>)}</div>}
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
    <PageHeader title="Shift Definitions" description="Configure company shift times and breaks." />
    {company ? <CompanyShifts key={generation} company={company} write={manage && writeCompany === company} />
      : <Alert>Select a company to view its shifts.</Alert>}
  </div>
}
