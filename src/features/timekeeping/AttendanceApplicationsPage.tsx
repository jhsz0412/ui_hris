import { FormField } from "@/components/ui/form-field"
import { useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { DialogActions } from "@/components/ui/dialog-actions"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Pager } from "@/components/ui/pager"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchableMultiSelect, SearchableSelect } from "@/components/ui/searchable-select"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { attendanceApplications, attendanceTypes, readOffsiteInput, readRemoteInput, readRestDayInput, type AttendanceInput, type AttendanceOptions, type AttendanceView, type CorrectionLine } from "./attendance-applications-api"
import { CtoAttendancePanel } from "./CtoAttendancePanel"
import { DtrFields, DtrSnapshot, WorkEvidence } from "./DtrFields"
import { AttendanceTimeFields, AttendanceTimeSnapshot } from "./AttendanceTimeFields"
import { AuthorizedWorkSummary, OffsiteFields, RemoteWorkFields, RestDayFields } from "./AttendanceWorkFields"
import { AttendanceExceptionCalendar } from "./AttendanceExceptionCalendar"

const label = (type: number) => attendanceTypes.find(item => item.value === type)?.label ?? "Attendance application"
const statuses = ["Draft", "Submitted", "UnderApproval", "Returned", "Approved", "Rejected", "Withdrawn", "Cancelled"]
const statusLabel = (status: string) => status === "UnderApproval" ? "Under approval" : status
const queryKey = (company: string) => ["attendance-applications", company]
const editable = (status: string) => status === "Draft" || status === "Returned"
const pending = (status: string) => status === "Submitted" || status === "UnderApproval"

function Editor({ company, mine, options, existing, close, saved }: {
  company: string; mine: boolean; options: AttendanceOptions; existing?: AttendanceView; close: () => void; saved: (id: string) => void
}) {
  const [type, setType] = useState(existing?.item.type ?? 1)
  const [employee, setEmployee] = useState(existing?.item.employeeId ?? options.ownEmployeeId ?? "")
  const [files, setFiles] = useState(existing?.evidence.map(file => file.versionId) ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [from, setFrom] = useState(existing?.item.from ?? options.localToday)
  const [lines, setLines] = useState<CorrectionLine[]>((existing?.details?.corrections as CorrectionLine[] | undefined) ?? [{ type: 1, originalIds: [] }])
  const [preview, setPreview] = useState<Record<string, unknown>>()
  const canCto = usePermission("leave.applications.read")
  const canReadCto = usePermission("leave.balances.read")
  const canChange = usePermission("scheduling.changes.read")
  const fileOptions = useQuery({
    queryKey: [...queryKey(company), "evidence", employee], retry: false, enabled: !!employee && type >= 3,
    queryFn: ({ signal }) => attendanceApplications.evidence(company, employee, signal),
  })
  const selectableFiles = fileOptions.data ?? existing?.evidence ?? []
  const singleDate = type === 3 || type === 4 || type === 7 || type === 8
  const work = useQuery({
    queryKey: [...queryKey(company), "work", employee, from], retry: false, enabled: singleDate && !!employee && !!from,
    queryFn: ({ signal }) => attendanceApplications.context(company, employee, from, signal),
  })

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError("")
    try {
      const input: AttendanceInput = {
        type, employeeId: employee || null, from, to: singleDate ? from : String(form.get("to")),
        reason: String(form.get("reason")), remarks: String(form.get("remarks")), version: existing?.version,
        evidence: selectableFiles.filter(item => files.includes(item.versionId))
          .map(({ documentId, versionId }) => ({ documentId, versionId })),
        details: type === 3 ? { corrections: lines }
          : type === 4 ? { excusedMinutes: Number(form.get("excusedMinutes")), category: String(form.get("category")) }
          : type === 7 ? { requestedTimeOut: String(form.get("requestedTimeOut")) }
          : type === 5 ? readOffsiteInput(form) : type === 6 ? readRemoteInput(form)
          : type === 8 ? readRestDayInput(form) : undefined,
      }
      if ((event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "preview")
        setPreview(await attendanceApplications.preview(company, input))
      else saved((await attendanceApplications.save(company, input, existing?.item.id)).item.id)
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save the application.") }
    finally { setBusy(false) }
  }

  return <Dialog title={existing ? "Edit attendance application" : "New attendance application"} size="lg" onClose={() => { if (!busy) close() }}>
    <form className="space-y-4" onSubmit={submit} onChange={() => setPreview(undefined)}>
      {error && <Alert variant="destructive">{error}</Alert>}
      <fieldset disabled={busy} className="space-y-3">
        <FormField label="Application type">
          <Select value={type} disabled={!!existing} onChange={event => setType(Number(event.target.value))}>
          {attendanceTypes.map(item => <option value={item.value} key={item.value}>{item.label}</option>)}
        </Select>
        </FormField>
        {type === 1 && (mine && canReadCto ? <CtoAttendancePanel company={company} />
          : canCto ? <Link className="text-primary underline" to="/leave/applications">Open CTO filing in My Leave</Link>
          : <Alert>CTO filing requires access to My Leave.</Alert>)}
        {type === 2 && (canChange ? <Link className="text-primary underline" to="/scheduling/changes">Open Change Schedule</Link>
          : <Alert>Change Schedule filing requires Scheduling access.</Alert>)}
        {type >= 3 && <>
          {!mine && <FormField label="Employee">
            <SearchableSelect aria-label="Employee" required disabled={!!existing} value={employee}
            onValueChange={value => { setEmployee(value); setFiles([]); setPreview(undefined) }}
            options={options.employees.map(item => ({ value: item.id, label: `${item.name} · ${item.number}` }))} />
          </FormField>}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label={singleDate ? "Target work date" : "From work date"}>
              <Input required name="from" type="date" value={from} onChange={event => setFrom(event.target.value)} />
            </FormField>
            {!singleDate && <FormField label="Through work date">
              <Input required name="to" type="date" defaultValue={existing?.item.to ?? options.localToday} />
            </FormField>}
          </div>
          {work.error && <Alert variant="destructive">{work.error.message}</Alert>}
          {work.data && type !== 8 && <WorkEvidence context={work.data} />}
          {type === 3 && <DtrFields context={work.data} lines={lines} onChange={value => { setLines(value); setPreview(undefined) }} />}
          {(type === 4 || type === 7) && <AttendanceTimeFields type={type} work={work.data} details={existing?.details} />}
          {type === 5 && <OffsiteFields categories={options.categories?.[5] ?? []} details={existing?.details} />}
          {type === 6 && <RemoteWorkFields categories={options.categories?.[6] ?? []} details={existing?.details} />}
          {type === 8 && <RestDayFields details={existing?.details} scheduleStatus={work.data?.schedule.status} />}
          {preview && type === 3 && <DtrSnapshot snapshot={preview} />}
          {preview && (type === 4 || type === 7) && <AttendanceTimeSnapshot snapshot={preview} />}
          {preview && (type === 5 || type === 6 || type === 8) && <AuthorizedWorkSummary snapshot={preview} />}
          <FormField label="Reason">
            <Textarea name="reason" required maxLength={1000} defaultValue={existing?.reason} className="min-h-24" />
          </FormField>
          <FormField label="Remarks"><Input name="remarks" maxLength={500} defaultValue={existing?.remarks ?? ""} /></FormField>
          <FormField label="Supporting files">
            <SearchableMultiSelect aria-label="Supporting files" placeholder="Select Employee Files versions"
            value={files} onValueChange={setFiles}
            options={selectableFiles.map(file => ({ value: file.versionId, label: file.name }))} />
          </FormField>
        </>}
      </fieldset>
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={close}>Close</Button>
        {type >= 3 && <Button type="submit" disabled={busy || !employee || files.length > 3}>Save draft</Button>}
        {options.enabled.includes(type) && <Button type="submit" value="preview" variant="outline" disabled={busy || !employee}>Validate preview</Button>}
      </DialogActions>
    </form>
  </Dialog>
}

function Details({ company, mine, id, write, review, options, edit, close }: {
  company: string; mine: boolean; id: string; write: boolean; review: boolean; options: AttendanceOptions;
  edit: (row: AttendanceView) => void; close: () => void
}) {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [cancellationReason, setCancellationReason] = useState("")
  const canUseMyOvertime = usePermission("overtime.self.own")
  const canReadOvertime = usePermission("overtime.requests.read")
  const query = useQuery<AttendanceView>({
    queryKey: [...queryKey(company), mine, "detail", id], retry: false,
    refetchInterval: state => pending(state.state.data?.item.status ?? "") ? 8000 : false,
    queryFn: ({ signal }) => attendanceApplications.details(company, id, mine, signal),
  })
  const data = query.data

  async function act(work: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try {
      await work()
      await client.invalidateQueries({ queryKey: queryKey(company) })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not change the application.") }
    finally { setBusy(false) }
  }

  return <Dialog title={data ? label(data.item.type) : "Attendance application"} onClose={() => { if (!busy) close() }}>
    {query.error ? <ErrorState message={query.error.message} onRetry={() => void query.refetch()} /> : !data ? <LoadingState className="p-0">Loading application…</LoadingState>
      : <div className="space-y-4">
        <p className="break-all text-sm">{data.item.number}</p>
        <p>{data.item.from} to {data.item.to} · {statusLabel(data.item.status)}</p>
        <p className="whitespace-pre-wrap">{data.reason}</p>
        {data.remarks && <p>{data.remarks}</p>}
        {data.item.type === 3 && data.submittedSnapshot && <DtrSnapshot snapshot={data.submittedSnapshot} />}
        {(data.item.type === 4 || data.item.type === 7) && data.submittedSnapshot &&
          <AttendanceTimeSnapshot snapshot={data.submittedSnapshot} />}
        {(data.item.type === 5 || data.item.type === 6 || data.item.type === 8) && data.submittedSnapshot &&
          <AuthorizedWorkSummary snapshot={data.submittedSnapshot} />}
        {data.item.type === 8 && data.item.status === "Approved" && data.submittedSnapshot?.requiresOvertime === true && <Alert>
          This authorization requires a separate overtime request.
          {((mine && canUseMyOvertime) || (!mine && canReadOvertime)) &&
            <Link className="ml-1 text-primary underline" to={mine ? "/overtime/mine" : "/overtime/requests"}>Open Overtime</Link>}
        </Alert>}
        {!!data.evidence.length && <ul aria-label="Supporting files" className="text-sm">{data.evidence.map(file =>
          <li key={file.versionId}>{file.name}</li>)}</ul>}
        {!!data.approval?.levels?.length && <ul aria-label="Approval progress">{data.approval.levels.map(level =>
          <li key={level.number}>{level.name} · {level.status} · {level.approvedTasks}/{level.totalTasks}</li>)}</ul>}
        <ul aria-label="Application history" className="text-sm">{data.history.map(event =>
          <li key={event.version}>{event.action} · {event.occurredAtUtc.slice(0, 10)}{event.notes && ` · ${event.notes}`}</li>)}</ul>
        {(error || data.routingError) && <Alert variant="destructive">{error || data.routingError}</Alert>}
        <div className="flex flex-wrap gap-2">
          {write && editable(data.item.status) && <>
            <Button variant="outline" disabled={busy} onClick={() => edit(data)}>Edit draft</Button>
            <Button disabled={busy || !options.enabled.includes(data.item.type)}
              onClick={() => void act(() => attendanceApplications.submit(company, id, data.version))}>Submit for approval</Button>
          </>}
          {write && (editable(data.item.status) || pending(data.item.status)) &&
            <Button variant="outline" disabled={busy} onClick={() => void act(() => attendanceApplications.cancel(company, id, data.version, 6))}>Withdraw</Button>}
          {review && data.item.status === "UnderApproval" &&
            <Button variant="outline" disabled={busy} onClick={() => void act(() => attendanceApplications.cancel(company, id, data.version, 3))}>Return</Button>}
        </div>
        {review && data.item.status === "Approved" && <form className="space-y-2" onSubmit={event => {
          event.preventDefault()
          if (cancellationReason.trim())
            void act(() => attendanceApplications.cancel(company, id, data.version, 7, cancellationReason))
        }}>
          <FormField label="Cancellation reason"><Input required maxLength={500} value={cancellationReason}
            onChange={event => setCancellationReason(event.target.value)} /></FormField>
          <Button variant="destructive" type="submit" disabled={busy || !cancellationReason.trim()}>Cancel authorization</Button>
        </form>}
      </div>}
  </Dialog>
}

function Workspace({ company, mine, write, review, overview }: {
  company: string; mine: boolean; write: boolean; review: boolean; overview: boolean
}) {
  const client = useQueryClient()
  const [url] = useSearchParams()
  const [filter, setFilter] = useState(() => ({ type: "", status: "", employeeId: mine ? "" : url.get("employee") ?? "",
    departmentId: "", from: "", to: "", offset: "0" }))
  const [opened, setOpened] = useState<string | undefined>(() => mine ? undefined : url.get("record") ?? undefined)
  const [editing, setEditing] = useState<true | AttendanceView>()
  const [showCto, setShowCto] = useState(false)
  const [showCalendar, setShowCalendar] = useState(overview)
  const canReadCto = usePermission("leave.balances.read")
  const options = useQuery({
    queryKey: [...queryKey(company), mine, "options"], retry: false,
    queryFn: ({ signal }) => attendanceApplications.options(company, mine, signal),
  })
  const list = useQuery({
    queryKey: [...queryKey(company), mine, filter], retry: false,
    queryFn: ({ signal }) => attendanceApplications.list(company, mine, filter, signal),
  })
  const names = new Map(options.data?.employees.map(employee => [employee.id, employee.name]) ?? [])

  function update(key: keyof typeof filter, value: string) {
    setFilter(prior => ({ ...prior, offset: "0", [key]: value }))
  }

  return <>
    {!mine && showCalendar && options.data && <AttendanceExceptionCalendar company={company} today={options.data.localToday}
      type={filter.type} departmentId={filter.departmentId} employeeId={filter.employeeId}
      onDay={date => setFilter(prior => ({ ...prior, status: "Approved", from: date, to: date, offset: "0" }))} />}
    {mine && canReadCto && <DirectorySurface title="CTO balance" toolbar={<Button variant="outline" onClick={() => setShowCto(!showCto)}>
      {showCto ? "Hide CTO activity" : "View CTO activity"}
    </Button>}>
      {showCto && <div className="p-4"><CtoAttendancePanel company={company} /></div>}
    </DirectorySurface>}
    <DirectorySurface title="Applications" toolbar={<div className="flex flex-wrap items-center gap-2">
      <Select aria-label="Application type filter" value={filter.type} onChange={event => update("type", event.target.value)}>
        <option value="">All application types</option>
        {attendanceTypes.map(item => <option value={item.value} key={item.value}>{item.label}</option>)}
      </Select>
      <Select aria-label="Status" value={filter.status} onChange={event => update("status", event.target.value)}>
        <option value="">All statuses</option>
        {statuses.map(status => <option value={status} key={status}>{statusLabel(status)}</option>)}
      </Select>
      {!mine && <SearchableSelect aria-label="Employee filter" placeholder="All employees" value={filter.employeeId}
        onValueChange={value => update("employeeId", value)}
        options={(options.data?.employees ?? []).filter(item => !filter.departmentId || item.departmentId === filter.departmentId)
          .map(item => ({ value: item.id, label: item.name }))} />}
      {!mine && <SearchableSelect aria-label="Department filter" placeholder="All departments" value={filter.departmentId}
        onValueChange={departmentId => setFilter(prior => ({ ...prior, departmentId, employeeId: "", offset: "0" }))}
        options={(options.data?.departments ?? []).map(item => ({ value: item.id, label: item.name }))} />}
      <Input aria-label="From work date" type="date" value={filter.from} onChange={event => update("from", event.target.value)} />
      <Input aria-label="Through work date" type="date" value={filter.to} onChange={event => update("to", event.target.value)} />
      {!mine && <Button variant="outline" onClick={() => setShowCalendar(!showCalendar)}>{showCalendar ? "Hide calendar" : "Show calendar"}</Button>}
      {write && options.data && <Button onClick={() => setEditing(true)}>New application</Button>}
    </div>} footer={(filter.offset !== "0" || list.data?.length === 50) && <Pager canPrevious={filter.offset !== "0"} canNext={list.data?.length === 50}
      onPrevious={() => update("offset", String(Number(filter.offset) - 50))} onNext={() => update("offset", String(Number(filter.offset) + 50))} />}>
      {options.error || list.error ? <ErrorState className="p-4" message={(options.error ?? list.error)?.message} onRetry={() => { void options.refetch(); void list.refetch() }} />
        : list.isPending ? <LoadingState rows={3}>Loading applications…</LoadingState>
        : !list.data.length ? <div className="p-4"><EmptyState title="No attendance applications match these filters." /></div>
        : <DirectoryRows label="Attendance applications" rows={list.data} columns={[
          { key: "type", label: "Type", primary: true, cell: row => label(row.type) },
          { key: "employee", label: "Employee", cell: row => names.get(row.employeeId) ?? "Employment" },
          { key: "dates", label: "Work dates", cell: row => `${row.from} to ${row.to}` },
          { key: "status", label: "Status", cell: row => <Badge variant="muted">{statusLabel(row.status)}</Badge> },
          { key: "details", label: "Actions", actions: true,
            cell: row => <Button variant="outline" size="sm" onClick={() => setOpened(row.id)}>Details</Button> },
        ]} />}
    </DirectorySurface>
    {options.data && opened && !editing && <Details company={company} mine={mine} id={opened} options={options.data}
      write={write} review={review} edit={setEditing} close={() => setOpened(undefined)} />}
    {options.data && editing && <Editor company={company} mine={mine} options={options.data}
      existing={editing === true ? undefined : editing} close={() => setEditing(undefined)}
      saved={id => { setOpened(id); setEditing(undefined); void client.invalidateQueries({ queryKey: queryKey(company) }) }} />}
  </>
}

function AttendanceWorkspace({ mine, overview = false }: { mine: boolean; overview?: boolean }) {
  const companies = useCompanyIds()
  const company = companies.length === 1 ? companies[0] : undefined
  const write = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const canWrite = usePermission("timekeeping.applications.manage")
  const canReview = usePermission("timekeeping.applications.review")
  return <div className="space-y-6">
    <PageHeader title={mine ? "My Attendance Applications" : overview ? "Attendance Overview" : "Attendance Applications"} />
    {company ? <Workspace key={`${company}/${generation}`} company={company} mine={mine}
      write={company === write && canWrite} review={company === write && canReview} overview={overview} />
      : <Alert>Select one company to view attendance applications.</Alert>}
  </div>
}

export default function AttendanceApplicationsPage() { return <AttendanceWorkspace mine={false} /> }
export function AttendanceOverviewPage() { return <AttendanceWorkspace mine={false} overview /> }
export function MyAttendanceApplicationsPage() { return <AttendanceWorkspace mine /> }
