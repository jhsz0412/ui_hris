import { SearchableSelect, SearchableMultiSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { ScheduleDayRows } from "./ScheduleDayRows"
import { schedulesApi, type Assignment, type Publication, type PublicationInput, type ScheduleEmployee } from "./scheduling-api"
import { useSchedulingCompany } from "./use-scheduling-company"

function CompanySchedules({ company, write }: { company: string; write: boolean }) {
  const [department, setDepartment] = useState("")
  const [employees, setEmployees] = useState<string[]>([])
  const [targets, setTargets] = useState<ScheduleEmployee[]>()
  const [selected, setSelected] = useState("")
  const [editing, setEditing] = useState<Assignment>()
  const [publication, setPublication] = useState<{ input: PublicationInput; result: Publication }>()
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

  function assign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const ids = editing ? [editing.employeeId] : targets?.map(employee => employee.id) ?? []
    void run(async () => {
      const saved = await schedulesApi.assign(company, { employeeIds: ids, patternVersionId: String(form.get("pattern")),
        cycleAnchorDate: String(form.get("anchor")), effectiveFrom: String(form.get("from")), effectiveTo: String(form.get("to") ?? "") || null,
        rowVersion: editing?.rowVersion }, editing?.id)
      setNotice(saved.length + (saved.length === 1 ? " assignment saved." : " assignments saved."))
      setEditing(undefined)
      setTargets(undefined)
      setPublication(undefined)
      void client.invalidateQueries({ queryKey: [...base, "assignments"] })
    })
  }

  if (options.isPending) return <p role="status">Loading schedule options…</p>
  if (options.error) return <Alert variant="destructive">{options.error.message}</Alert>
  return <div className="space-y-5">
    {error && <Alert variant="destructive">{error}</Alert>}
    {notice && <Alert>{notice}</Alert>}
    <DirectorySurface title="Target employments">
      <div className="space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Department<SearchableSelect value={department} disabled={busy}
            onValueChange={nextValue => { setDepartment(nextValue); setTargets(undefined); setPublication(undefined) }}
            aria-label="Department" placeholder="Choose employees directly"
            options={options.data.departments.map(group => ({ value: group.id, label: group.name }))} /></label>
          <FormField label="Employees" htmlFor="schedule-target-employees">
            <SearchableMultiSelect id="schedule-target-employees" disabled={!!department || busy} value={employees}
            onValueChange={nextValue => {
            setEmployees(nextValue); setTargets(undefined); setPublication(undefined)
          }}
              placeholder="Search employees"
              options={options.data.employees.map(employee => ({ value: employee.id, label: `${employee.name} · ${employee.number}` }))} />
          </FormField>
        </div>
        <Button variant="outline" disabled={busy || (!department && !employees.length)} onClick={() => { void run(async () => {
          setPublication(undefined)
          setTargets(await schedulesApi.targets(company, department ? [] : employees, department || null))
        }) }}>Preview targets</Button>
        {targets && (targets.length ? <ul className="text-sm" aria-label="Selected employments">
          {targets.map(employee => <li key={employee.id}>{employee.name} · {employee.number}</li>)}
        </ul> : <p>No eligible employments in this selection.</p>)}
      </div>
    </DirectorySurface>
    <DirectorySurface title="Effective-dated assignments" toolbar={<SearchableSelect aria-label="View assignments for employee" className="w-auto" value={selected}
      onValueChange={nextValue => { setSelected(nextValue); setEditing(undefined) }}
      placeholder="View an employee’s assignments"
      options={options.data.employees.map(employee => ({ value: employee.id, label: `${employee.name} · ${employee.number}` }))} />}>
      {assignments.error && <Alert variant="destructive">{assignments.error.message}</Alert>}
      {assignments.data?.length ? <DirectoryRows rows={assignments.data} label="Schedule assignments" columns={[
        { key: "from", label: "Effective from", primary: true, cell: row => row.effectiveFrom },
        { key: "to", label: "Effective through", cell: row => row.effectiveTo ?? "Ongoing" },
        { key: "anchor", label: "Cycle day one", cell: row => row.cycleAnchorDate },
        { key: "pattern", label: "Pattern", cell: row => options.data.patterns.find(pattern => pattern.revisionId === row.patternVersionId)?.name ?? "Prior revision" },
        { key: "actions", label: "Actions", actions: true, cell: row => write &&
          <Button variant="outline" size="sm" onClick={() => setEditing(row)}>Edit</Button> },
      ]} /> : <p className="p-4">{selected ? "No assignments to display." : "Choose an employee to see their assignments."}</p>}
      {write && (editing || !!targets?.length) && <form key={editing?.id ?? "new"} onSubmit={assign} className="grid gap-3 p-4 sm:grid-cols-2">
        <label>Pattern revision<SearchableSelect name="pattern" required defaultValue={editing?.patternVersionId ?? ""} aria-label="Pattern revision"
          placeholder="Choose pattern"
          options={[
            ...(editing && !options.data.patterns.some(row => row.revisionId === editing.patternVersionId) ? [{ value: editing.patternVersionId, label: "Keep assigned revision" }] : []),
            ...options.data.patterns.map(pattern => ({ value: pattern.revisionId, label: `${pattern.name} · Version ${pattern.version}` })),
          ]} /></label>
        <label>Cycle day one<Input required name="anchor" type="date" defaultValue={editing?.cycleAnchorDate ?? options.data.localToday} /></label>
        <label>Effective from<Input required name="from" type="date" defaultValue={editing?.effectiveFrom ?? options.data.localToday} /></label>
        <label>Effective through<Input name="to" type="date" defaultValue={editing?.effectiveTo ?? ""} /></label>
        <div className="flex gap-2"><Button type="submit" disabled={busy}>{editing ? "Save assignment" : "Assign to confirmed targets"}</Button>
          {editing && <Button type="button" variant="outline" onClick={() => setEditing(undefined)}>Cancel edit</Button>}</div>
      </form>}
    </DirectorySurface>
    <DirectorySurface title="Schedule publication" toolbar={<form onSubmit={event => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      if (!targets?.length) return
      const input = { employeeIds: targets.map(employee => employee.id), from: String(form.get("from")), to: String(form.get("to")) }
      void run(async () => { setPublication({ input, result: await schedulesApi.publish(company, input, true) }) })
    }} className="flex flex-wrap items-end gap-2">
      <label>Publish from<Input name="from" required type="date" defaultValue={options.data.localToday} onChange={() => setPublication(undefined)} /></label>
      <label>Publish through<Input name="to" required type="date" defaultValue={options.data.localToday} onChange={() => setPublication(undefined)} /></label>
      <Button type="submit" variant="outline" disabled={busy || !targets?.length}>Preview publication</Button>
    </form>}>
      {!publication ? <p className="p-4">Preview the selected employments and dates before publishing.</p>
        : <div className="space-y-3">
          {publication.result.errors.length > 0 && <Alert variant="destructive">{publication.result.errors[0]}</Alert>}
          <ScheduleDayRows days={publication.result.days} names={names} />
          {write && <div className="flex justify-end p-4"><Button disabled={busy || !!publication.result.errors.length || publication.result.days.every(day => day.isPublished)}
            onClick={() => { void run(async () => {
              const result = await schedulesApi.publish(company, publication.input, false)
              setPublication({ ...publication, result })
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
  return <div className="space-y-5">
    <PageHeader title="Schedule Administration" description="Assign schedule patterns and publish work dates for company employments." />
    {company ? <CompanySchedules key={generation} company={company} write={manage && company === writeCompany} />
      : <Alert>Select a company to administer schedules.</Alert>}
  </div>
}
