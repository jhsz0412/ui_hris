import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect, SearchableMultiSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { ReconciliationRows, ScheduleDayRows, ScheduleShiftDetails, ScheduleShiftSummary } from "./ScheduleDayRows"
import {
  schedulesApi, type Assignment, type AssignmentConflict, type AssignmentInput, type AssignmentPreview,
  type AssignmentType, type Publication, type PublicationInput, type ScheduleEmployee, type ScheduleOptions,
} from "./scheduling-api"
import { useSchedulingCompany } from "./use-scheduling-company"

const weekdayOptions = [
  { value: 1, label: "Monday" }, { value: 2, label: "Tuesday" }, { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" }, { value: 5, label: "Friday" }, { value: 6, label: "Saturday" },
  { value: 7, label: "Sunday" },
]

let operationSequence = 0
function newOperationId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `schedule-${Date.now()}-${++operationSequence}`
}

function durationDays(from: string, to: string) {
  if (!from || !to) return null
  const start = Date.parse(from + "T00:00:00Z")
  const end = Date.parse(to + "T00:00:00Z")
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null
  return Math.floor((end - start) / 86_400_000) + 1
}

function conflictLabel(conflict: AssignmentConflict) {
  const labels: Record<number, string> = {
    1: "Duplicate assignment", 2: "Overlapping assignment", 3: "Published schedule conflict",
    4: "Historical schedule conflict", 5: "Overnight conflict", 6: "Approved or pending leave",
    7: "Existing overtime", 8: "Resolution error",
  }
  return labels[conflict.type] ?? "Conflict"
}

type Draft = {
  name: string; assignmentType: AssignmentType; effectiveFrom: string; effectiveTo: string
  shiftRevisionId: string; templateRevisionId: string; workingDays: number[]
  rotationStartPosition: string; cycleAnchorDate: string; remarks: string
}

function initialDraft(editing: Assignment | undefined, options: ScheduleOptions): Draft {
  const type: AssignmentType = editing?.assignmentType ?? 2
  return {
    name: editing?.name ?? "",
    assignmentType: type,
    effectiveFrom: editing?.effectiveFrom ?? options.localToday,
    effectiveTo: editing?.effectiveTo ?? "",
    shiftRevisionId: editing?.shiftRevisionId ?? "",
    templateRevisionId: type === 2 ? editing?.patternVersionId ?? "" : "",
    workingDays: editing?.workingDays?.length ? [...editing.workingDays] : [1, 2, 3, 4, 5],
    rotationStartPosition: editing?.rotationStartPosition != null ? String(editing.rotationStartPosition) : "",
    cycleAnchorDate: editing?.cycleAnchorDate ?? options.localToday,
    remarks: editing?.remarks ?? "",
  }
}

function AssignmentEditor({ company, options, editing, targets, run, onSaved }: {
  company: string; options: ScheduleOptions; editing?: Assignment; targets?: ScheduleEmployee[]
  run: (work: () => Promise<void>) => Promise<void>; onSaved: (count: number) => void
}) {
  const [draft, setDraft] = useState<Draft>(() => initialDraft(editing, options))
  const [replaceConflicts, setReplaceConflicts] = useState(false)
  const [preview, setPreview] = useState<AssignmentPreview>()
  const [operationId, setOperationId] = useState(newOperationId)
  const names = new Map(options.employees.map(employee => [employee.id, employee.name]))
  const shifts = options.shifts ?? []
  const selectedPattern = options.patterns.find(pattern => pattern.revisionId === draft.templateRevisionId)
  const duration = draft.effectiveTo ? durationDays(draft.effectiveFrom, draft.effectiveTo) : null

  function resetPreview() {
    setPreview(undefined)
    setReplaceConflicts(false)
    setOperationId(newOperationId())
  }

  function updateDraft(patch: Partial<Draft>) {
    setDraft(current => ({ ...current, ...patch }))
    resetPreview()
  }

  function buildInput(replace: boolean): AssignmentInput {
    const isTemplate = draft.assignmentType === 2
    const rotation = draft.rotationStartPosition.trim()
    return {
      employeeIds: editing ? [editing.employeeId] : targets?.map(employee => employee.id) ?? [],
      patternVersionId: isTemplate ? draft.templateRevisionId : "00000000-0000-0000-0000-000000000000",
      cycleAnchorDate: isTemplate ? (draft.cycleAnchorDate || draft.effectiveFrom || options.localToday) : "0001-01-01",
      effectiveFrom: draft.effectiveFrom,
      effectiveTo: draft.effectiveTo || null,
      rowVersion: editing?.rowVersion,
      name: draft.name.trim() || null,
      assignmentType: draft.assignmentType,
      shiftRevisionId: isTemplate ? null : draft.shiftRevisionId || null,
      workingDays: isTemplate ? null : [...draft.workingDays].sort((left, right) => left - right),
      rotationStartPosition: isTemplate && rotation !== "" ? Number(rotation) : null,
      remarks: draft.remarks.trim() || null,
      templateRevisionId: isTemplate ? draft.templateRevisionId : null,
      replaceConflicts: replace,
      operationId,
      assignmentId: editing?.id ?? null,
    }
  }

  function previewAssignment() {
    const input = buildInput(replaceConflicts)
    void run(async () => {
      const result = await schedulesApi.previewAssignment(company, input)
      setPreview(result)
      if (!result.conflicts.some(conflict => conflict.canReplace)) setReplaceConflicts(false)
    })
  }

  function changeReplace(checked: boolean) {
    setReplaceConflicts(checked)
    const input = { ...buildInput(checked), operationId }
    void run(async () => setPreview(await schedulesApi.previewAssignment(company, input)))
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!preview?.canSave) return
    const input = buildInput(replaceConflicts)
    void run(async () => {
      const saved = await schedulesApi.assign(company, input, editing?.id)
      onSaved(saved.length)
    })
  }

  const replaceable = !!preview?.conflicts.some(conflict => conflict.canReplace)
  return <form onSubmit={save} className="space-y-4 border-t border-border p-4" aria-label="Schedule assignment form">
    <fieldset className="space-y-3" disabled={false}>
      <section className="space-y-3" aria-label="Assignment details">
        <h3 className="text-sm font-semibold text-foreground">Assignment details</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Assignment name">
            <Input maxLength={150} value={draft.name} placeholder="Optional descriptive name"
            onChange={event => updateDraft({ name: event.target.value })} />
          </FormField>
          <FormField label="Assignment Type">
            <Select value={draft.assignmentType}
            onChange={event => updateDraft({ assignmentType: Number(event.target.value) as AssignmentType })}>
            <option value={1}>Range</option><option value={2}>Template</option></Select>
          </FormField>
          <FormField label="Effective from">
            <Input required type="date" value={draft.effectiveFrom}
            onChange={event => updateDraft({ effectiveFrom: event.target.value })} />
          </FormField>
          <FormField label="Effective through">
            <Input type="date" value={draft.effectiveTo}
            onChange={event => updateDraft({ effectiveTo: event.target.value })} />
          </FormField>
        </div>
        <p className="text-xs text-muted-foreground">
          {draft.effectiveTo ? (duration == null ? "Check the effective date range." : `Duration: ${duration} ${duration === 1 ? "day" : "days"}.`) : "Duration: ongoing."}
        </p>
      </section>

      {draft.assignmentType === 1 ? <section className="space-y-3" aria-label="Work shift range">
        <h3 className="text-sm font-semibold text-foreground">Work shift range</h3>
        <FormField label="Work shift" htmlFor="schedule-assignment-shift">
          <SearchableSelect id="schedule-assignment-shift" required value={draft.shiftRevisionId}
            onValueChange={value => updateDraft({ shiftRevisionId: value })} aria-label="Work shift"
            placeholder="Choose a work shift"
            options={[
              ...(draft.shiftRevisionId && !shifts.some(shift => shift.revisionId === draft.shiftRevisionId)
                ? [{ value: draft.shiftRevisionId, label: "Keep assigned shift revision" }] : []),
              ...shifts.map(shift => ({ value: shift.revisionId, label: `${shift.code} · ${shift.name}` })),
            ]} />
        </FormField>
        <fieldset aria-label="Working days" className="space-y-2">
          <legend className="text-sm font-medium text-foreground">Working days</legend>
          <div className="flex flex-wrap gap-3">
            {weekdayOptions.map(day => <label key={day.value} className="flex items-center gap-2 text-sm">
              <Checkbox checked={draft.workingDays.includes(day.value)} onChange={event => {
                const next = event.target.checked
                  ? [...draft.workingDays, day.value]
                  : draft.workingDays.filter(value => value !== day.value)
                updateDraft({ workingDays: next })
              }} /> {day.label}
            </label>)}
          </div>
          <p className="text-xs text-muted-foreground">Days not selected are rest days.</p>
        </fieldset>
      </section> : <section className="space-y-3" aria-label="Work schedule template">
        <h3 className="text-sm font-semibold text-foreground">Work schedule template</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Work schedule template" htmlFor="schedule-assignment-template">
            <SearchableSelect id="schedule-assignment-template" required value={draft.templateRevisionId}
              onValueChange={value => updateDraft({ templateRevisionId: value })} aria-label="Work schedule template"
              placeholder="Choose a template revision"
              options={[
                ...(draft.templateRevisionId && !options.patterns.some(pattern => pattern.revisionId === draft.templateRevisionId)
                  ? [{ value: draft.templateRevisionId, label: "Keep assigned template revision" }] : []),
                ...options.patterns.map(pattern => ({
                  value: pattern.revisionId, label: `${pattern.name} · Version ${pattern.version}`,
                })),
              ]} />
          </FormField>
          <div>
            <FormField label="Rotation start position" htmlFor="schedule-assignment-rotation">
              <Input id="schedule-assignment-rotation" type="number" min={1} max={selectedPattern?.cycleLength ?? 56}
                value={draft.rotationStartPosition} placeholder="Optional cycle day"
                onChange={event => updateDraft({ rotationStartPosition: event.target.value })} />
            </FormField>
            {selectedPattern?.cycleLength ? <span className="mt-1 block text-xs text-muted-foreground">
              Cycle length: {selectedPattern.cycleLength} {selectedPattern.cycleLength === 1 ? "day" : "days"}
            </span> : null}
          </div>
          <FormField label="Cycle day one" htmlFor="schedule-assignment-cycle-day">
            <Input id="schedule-assignment-cycle-day" type="date" value={draft.cycleAnchorDate} disabled={draft.rotationStartPosition.trim() !== ""}
              onChange={event => updateDraft({ cycleAnchorDate: event.target.value })} />
          </FormField>
        </div>
      </section>}

      <section className="space-y-3" aria-label="Assignment notes and actions">
        <FormField label="Remarks">
          <Textarea rows={2} maxLength={1000} value={draft.remarks} placeholder="Optional assignment remarks"
          onChange={event => updateDraft({ remarks: event.target.value })} />
        </FormField>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={false} onClick={previewAssignment}>Preview assignment</Button>
          <Button type="submit" disabled={!preview?.canSave}>{editing ? "Save assignment" : "Assign to confirmed targets"}</Button>
          {editing && <span className="text-xs text-muted-foreground self-center">Editing {editing.name || editing.effectiveFrom}.</span>}
        </div>
      </section>
    </fieldset>

    {preview && <section className="space-y-3 rounded-lg border border-border bg-muted/30 p-3" aria-label="Assignment preview">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Assignment preview</h3>
        <p className="text-sm text-muted-foreground">
          {preview.effectiveFrom} to {preview.effectiveTo ?? "ongoing"} · {preview.durationDays ? `${preview.durationDays} ${preview.durationDays === 1 ? "day" : "days"}` : "Ongoing"} · {preview.workingDays} working {preview.workingDays === 1 ? "day" : "days"} · {preview.restDays} rest {preview.restDays === 1 ? "day" : "days"} · {preview.totalExpectedMinutes} expected minutes
        </p>
      </div>
      {preview.conflicts.length > 0 && <div className="space-y-2">
        <h4 className="text-sm font-semibold text-foreground">Conflicts</h4>
        <ul aria-label="Assignment conflicts" className="space-y-1 text-sm">
          {preview.conflicts.map((conflict, index) => <li key={`${conflict.type}-${conflict.employeeId ?? ""}-${conflict.workDate ?? ""}-${index}`}
            className={conflict.canReplace ? "text-foreground" : "text-destructive"}>
            <span className="font-medium">{conflictLabel(conflict)}:</span> {conflict.message}{" "}
            <span className="text-xs text-muted-foreground">({conflict.canReplace ? "Replaceable" : "Blocked"})</span>
          </li>)}
        </ul>
      </div>}
      <ReconciliationRows items={preview.reconciliation} names={names} />
      {replaceable && <label className="flex items-start gap-2 text-sm">
        <Checkbox checked={replaceConflicts} onChange={event => changeReplace(event.target.checked)} />
        <span>Replace conflicting future schedules and acknowledge affected leave/overtime</span>
      </label>}
      <div className="space-y-2">
        <h4 className="text-sm font-semibold text-foreground">Preview schedule days</h4>
        <ul aria-label="Preview schedule days" className="max-h-56 space-y-1 overflow-auto rounded-md border border-border bg-background p-2 text-sm">
          {preview.days.slice(0, 400).map(day => <li key={`${day.employeeId}-${day.workDate}`}>
            {day.isRest ? `${names.get(day.employeeId) ?? "Employment"} · ${day.workDate} · Rest day` :
              <details>
                <summary className="cursor-pointer">{names.get(day.employeeId) ?? "Employment"} · {day.workDate} · <ScheduleShiftSummary day={day} /> · {day.expectedMinutes} min</summary>
                <div className="pb-2 pl-4"><ScheduleShiftDetails day={day} /></div>
              </details>}
          </li>)}
        </ul>
        {preview.days.length > 400 && <p className="text-xs text-muted-foreground">Showing the first 400 preview days.</p>}
      </div>
      {!preview.canSave && <p className="text-xs text-muted-foreground">
        {replaceable ? "Acknowledge replacement to continue, or resolve blocked conflicts." : "Resolve blocked conflicts before saving."}
      </p>}
    </section>}
  </form>
}

function CompanySchedules({ company, write }: { company: string; write: boolean }) {
  const [department, setDepartment] = useState("")
  const [search, setSearch] = useState("")
  const [employees, setEmployees] = useState<string[]>([])
  const [available, setAvailable] = useState<ScheduleEmployee[]>()
  const [targets, setTargets] = useState<ScheduleEmployee[]>()
  const [selected, setSelected] = useState("")
  const [editing, setEditing] = useState<Assignment>()
  const [publication, setPublication] = useState<{ input: PublicationInput; result: Publication; completed?: boolean }>()
  const [publishReplace, setPublishReplace] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const client = useQueryClient()
  const base = ["scheduling", company, "administration"]
  const options = useQuery({ queryKey: [...base, "options"], retry: false, queryFn: ({ signal }) => schedulesApi.options(company, signal) })
  const assignments = useQuery({ queryKey: [...base, "assignments", selected], enabled: !!selected, retry: false,
    queryFn: ({ signal }) => schedulesApi.assignments(company, selected, signal) })
  const names = new Map(options.data?.employees.map(employee => [employee.id, employee.name]))

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError("")
    setNotice("")
    try { await work() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to complete schedule operation.") }
    finally { setBusy(false) }
  }

  function resetTargets() {
    setAvailable(undefined)
    setTargets(undefined)
    setPublication(undefined)
  }

  function previewTargets() {
    const hasFilters = !!department || search.trim() !== ""
    const ids = hasFilters ? [] : employees
    void run(async () => {
      setPublication(undefined)
      const result = await schedulesApi.targets(company, ids, department || null, search.trim() || null)
      setAvailable(result)
      setTargets(result)
    })
  }

  function savedAssignment(count: number) {
    setNotice(count + (count === 1 ? " assignment saved." : " assignments saved."))
    setEditing(undefined)
    setAvailable(undefined)
    setTargets(undefined)
    setPublication(undefined)
    void client.invalidateQueries({ queryKey: [...base, "assignments"] })
  }

  if (options.isPending) return <LoadingState className="p-0">Loading schedule options…</LoadingState>
  if (options.error) return <Alert variant="destructive">{options.error.message}</Alert>
  return <div className="space-y-5">
    {error && <Alert variant="destructive">{error}</Alert>}
    {notice && <Alert>{notice}</Alert>}
    <DirectorySurface title="Target employments">
      <div className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Department">
            <SearchableSelect value={department} disabled={busy}
            onValueChange={nextValue => { setDepartment(nextValue); resetTargets() }}
            aria-label="Department" placeholder="All departments"
            options={options.data.departments.map(group => ({ value: group.id, label: group.name }))} />
          </FormField>
          <FormField label="Employee search" htmlFor="schedule-target-search">
            <Input id="schedule-target-search" value={search} disabled={busy} placeholder="Name or employee number"
              onChange={event => { setSearch(event.target.value); resetTargets() }} />
          </FormField>
          <FormField label="Employees" htmlFor="schedule-target-employees">
            <SearchableMultiSelect id="schedule-target-employees" disabled={!!department || search.trim() !== "" || busy} value={employees}
              onValueChange={nextValue => { setEmployees(nextValue); resetTargets() }}
              placeholder="Search employees"
              options={options.data.employees.map(employee => ({ value: employee.id, label: `${employee.name} · ${employee.number}` }))} />
          </FormField>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={busy} onClick={previewTargets}>Preview targets</Button>
          <span className="text-xs text-muted-foreground">Leave filters empty to load all authorized employments.</span>
        </div>
        {available && (available.length ? <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted-foreground">{targets?.length ?? 0} of {available.length} authorized employments selected.</p>
            <Button variant="outline" size="sm" disabled={busy || (targets?.length ?? 0) === available.length}
              onClick={() => { setTargets(available); setPublication(undefined) }}>Select all authorized results</Button>
          </div>
          <ul aria-label="Authorized employments" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {available.map(employee => {
              const checked = targets?.some(target => target.id === employee.id) ?? false
              return <li key={employee.id}>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={checked} disabled={busy} onChange={event => {
                    const next = event.target.checked
                      ? [...(targets ?? []), employee]
                      : (targets ?? []).filter(target => target.id !== employee.id)
                    setTargets(next)
                    setPublication(undefined)
                  }} /> {employee.name} · {employee.number}
                </label>
              </li>
            })}
          </ul>
        </div> : <p>No eligible employments in this selection.</p>)}
      </div>
    </DirectorySurface>
    <DirectorySurface title="Effective-dated assignments" toolbar={<SearchableSelect aria-label="View assignments for employee" className="w-auto" value={selected}
      onValueChange={nextValue => { setSelected(nextValue); setEditing(undefined) }}
      placeholder="View an employee’s assignments"
      options={options.data.employees.map(employee => ({ value: employee.id, label: `${employee.name} · ${employee.number}` }))} />}>
      {assignments.error && <Alert variant="destructive">{assignments.error.message}</Alert>}
      {assignments.data?.length ? <DirectoryRows rows={assignments.data} label="Schedule assignments" columns={[
        { key: "name", label: "Assignment", primary: true, cell: row => row.name || `${row.effectiveFrom} assignment` },
        { key: "type", label: "Type", cell: row => row.assignmentType === 1 ? "Range" : "Template" },
        { key: "from", label: "Effective from", cell: row => row.effectiveFrom },
        { key: "to", label: "Effective through", cell: row => row.effectiveTo ?? "Ongoing" },
        { key: "duration", label: "Duration", cell: row => row.durationDays ? `${row.durationDays} ${row.durationDays === 1 ? "day" : "days"}` : "Ongoing" },
        { key: "source", label: "Shift / Template", cell: row => row.assignmentType === 1
          ? options.data.shifts?.find(shift => shift.revisionId === row.shiftRevisionId)?.name ?? "Work shift"
          : options.data.patterns.find(pattern => pattern.revisionId === row.patternVersionId)?.name ?? "Prior revision" },
        { key: "rules", label: "Rules", cell: row => row.assignmentType === 1
          ? (row.workingDays?.map(day => weekdayOptions.find(option => option.value === day)?.label.slice(0, 3)).join(", ") || "")
          : row.rotationStartPosition ? `Start day ${row.rotationStartPosition}` : `Cycle day one ${row.cycleAnchorDate}` },
        { key: "created", label: "Created", cell: row => row.createdAtUtc.slice(0, 10) },
        { key: "remarks", label: "Remarks", cell: row => row.remarks ?? "" },
        { key: "actions", label: "Actions", actions: true, cell: row => write &&
          <Button variant="outline" size="sm" onClick={() => setEditing(row)}>Edit</Button> },
      ]} /> : <p className="p-4">{selected ? "No assignments to display." : "Choose an employee to see their assignments."}</p>}
      {write && (editing || !!targets?.length) && <AssignmentEditor
        key={editing?.id ?? `new-${targets?.map(target => target.id).join(",")}`}
        company={company} options={options.data} editing={editing} targets={targets} run={run} onSaved={savedAssignment} />}
    </DirectorySurface>
    <DirectorySurface title="Schedule publication" toolbar={<form onSubmit={event => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      if (!targets?.length) return
      const input: PublicationInput = {
        employeeIds: targets.map(employee => employee.id), from: String(form.get("from")), to: String(form.get("to")),
        replaceConflicts: publishReplace, operationId: newOperationId(),
      }
      void run(async () => { setPublication({ input, result: await schedulesApi.publish(company, input, true) }) })
    }} className="flex flex-wrap items-end gap-2">
      <FormField label="Publish from">
        <Input name="from" required type="date" defaultValue={options.data.localToday} onChange={() => setPublication(undefined)} />
      </FormField>
      <FormField label="Publish through">
        <Input name="to" required type="date" defaultValue={options.data.localToday} onChange={() => setPublication(undefined)} />
      </FormField>
      <label className="flex items-center gap-2 pb-1 text-sm">
        <Checkbox checked={publishReplace} onChange={event => { setPublishReplace(event.target.checked); setPublication(undefined) }} />
        Replace conflicting future schedules
      </label>
      <Button type="submit" variant="outline" disabled={busy || !targets?.length}>Preview publication</Button>
    </form>}>
      {!publication ? <p className="p-4">Preview the selected employments and dates before publishing.</p>
        : <div className="space-y-3">
          {publication.result.errors.length > 0 && <Alert variant="destructive">{publication.result.errors[0]}</Alert>}
          <ScheduleDayRows days={publication.result.days} names={names} company={company} />
          {!!publication.result.reconciliation?.length && <div className="space-y-2 px-4">
            <ReconciliationRows items={publication.result.reconciliation} names={names} />
            {write && !publication.completed && publication.result.requiresReconciliation &&
              <label className="flex items-start gap-2 text-sm">
                <Checkbox checked={!!publication.input.acknowledgeReconciliation} disabled={busy} onChange={event =>
                  setPublication({ ...publication, input: { ...publication.input, acknowledgeReconciliation: event.target.checked } })} />
                I reviewed the affected records and acknowledge that they require reconciliation.
              </label>}
          </div>}
          {write && <div className="flex justify-end p-4"><Button disabled={busy || !!publication.result.errors.length ||
            (publication.result.requiresReconciliation && !publication.input.acknowledgeReconciliation) ||
            (publication.result.days.length > 0 && publication.result.days.every(day => day.isPublished))}
            onClick={() => { void run(async () => {
              const result = await schedulesApi.publish(company, publication.input, false)
              setPublication({ ...publication, result, completed: true })
              setNotice(result.created + " schedule days published.")
              void client.invalidateQueries({ queryKey: ["scheduling", company, "mine"] })
            }) }}>Publish schedule</Button></div>}
        </div>}
    </DirectorySurface>
  </div>
}

export default function ScheduleAdministrationPage() {
  const { company, writeCompany, generation } = useSchedulingCompany()
  const manage = usePermission("scheduling.schedules.manage")
  return <div className="space-y-6">
    <PageHeader title="Schedule Administration" description="Assign work shift ranges or rotation templates in bulk, review conflicts and publish work dates for company employments." />
    {company ? <CompanySchedules key={generation} company={company} write={manage && company === writeCompany} />
      : <Alert>Select a company to administer schedules.</Alert>}
  </div>
}
