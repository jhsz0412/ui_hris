import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Printer } from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useAccount, usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { EmployeeOvertimeHistory } from "@/features/overtime/EmployeeOvertimeHistory"
import { EmployeeAttendanceHistory } from "@/features/timekeeping/EmployeeAttendanceHistory"
import ClearanceChecklist from "./ClearanceChecklist"
import ExitInterviewPanel from "./ExitInterviewPanel"
import OffboardingLifecycle from "./OffboardingLifecycle"
import { casesApi as api, type OffboardingCase, type OffboardingInput } from "./case-api"

const kinds = ["Manual authorization", "Authorized separation request", "Personnel contract", "Employee Relations action"]

export default function EmployeeOffboardingPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const manage = usePermission("offboarding.employees.manage")
  const write = useWriteCompanyId()
  return <div className="space-y-6"><PageHeader title="Employee Offboarding" />
    {company ? <Workspace key={company + ":" + generation} company={company} manage={manage && company === write} />
      : <Alert>Select one company to view employee offboarding.</Alert>}
  </div>
}

function Workspace({ company, manage }: { company: string; manage: boolean }) {
  const [params, setParams] = useSearchParams()
  const account = useAccount()
  const writeCompany = useWriteCompanyId()
  const canAct = (usePermission("offboarding.tasks.act") || manage) && company === writeCompany
  const id = params.get("record")
  const employee = params.get("employee")
  const view = params.get("view")
  const [create, setCreate] = useState(manage && params.get("view") === "new")
  const client = useQueryClient()
  const key = ["offboarding", company, "cases"]
  const list = useQuery({ queryKey: [...key, "list", employee], queryFn: ({ signal }) => api.list(company, employee, signal) })
  const rows = (list.data ?? []).filter(item => {
    if (view === "active") return item.status === "Open" || item.status === "PendingExecution"
    if (view === "pending") return item.tasks.some(task => task.status === "Pending" || task.status === "InProgress")
    if (view === "overdue") return item.overdueTasks > 0
    if (view === "completed") return item.status === "Executed" || item.status === "Closed"
    if (view === "followups") return item.obligations.some(obligation => obligation.status === "Open")
    return true
  })
  const due = useQuery({
    queryKey: [...key, "due"],
    enabled: manage,
    queryFn: ({ signal }) => api.due(company, signal),
  })
  const detail = useQuery({ queryKey: [...key, id], enabled: !!id, queryFn: ({ signal }) => api.detail(company, id!, signal) })
  function open(record?: string) {
    setParams(previous => {
      if (record) previous.set("record", record)
      else previous.delete("record")
      previous.delete("view")
      return previous
    })
  }
  async function changed(item: OffboardingCase) {
    client.setQueryData([...key, item.id], item)
    await client.invalidateQueries({ queryKey: ["offboarding", company] })
  }
  return <>
    <DirectorySurface title={employee ? "Employee separation history" : view ? "Filtered clearance records" : "Clearance records"}
      toolbar={manage && <Button onClick={() => setCreate(true)}>Initialize offboarding</Button>}>
      {list.isPending ? <LoadingState rows={3}>Loading employee records…</LoadingState>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : !rows.length ? <div className="p-4"><EmptyState title="No employee offboarding records match this view." /></div>
        : <DirectoryRows label="Employee offboarding" rows={rows} columns={[
          { key: "employee", label: "Employee", primary: true, cell: item => <Button variant="link" onClick={() => open(item.id)}>{item.employeeName ?? "Employee"}</Button> },
          { key: "date", label: "Effective date", cell: item => item.effectiveDate },
          { key: "target", label: "Clearance target", cell: item => item.targetDate },
          { key: "progress", label: "Clearance", cell: item => <>{item.completedTasks + item.waivedTasks}/{item.totalTasks} resolved{item.overdueTasks > 0 && " · " + item.overdueTasks + " overdue"}</> },
          { key: "status", label: "Status", cell: item => item.status },
        ]} />}
    </DirectorySurface>
    {manage && <section className="space-y-2 rounded-lg border p-4" aria-label="Due separations">
      <h2 className="text-base font-semibold">Due effective separations</h2>
      {due.isPending ? <LoadingState className="p-0">Loading due separations…</LoadingState>
        : due.error ? <ErrorState className="p-4" message={due.error.message} onRetry={() => void due.refetch()} />
        : !due.data.length ? <p className="text-sm text-muted-foreground">No approved separations are due for execution.</p>
        : <ul className="space-y-2">{due.data.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3">
          <span>{item.employeeName ?? "Employee"} · effective {item.effectiveDate}</span>
          <Button size="sm" variant="outline" onClick={() => open(item.id)}>Review execution</Button>
        </li>)}</ul>}
    </section>}
    {id && <Dialog title={detail.data?.employeeName ?? "Offboarding details"} size="xl" onClose={() => open()}>
      {detail.isPending ? <LoadingState className="p-0">Loading clearance…</LoadingState> : detail.error ? <ErrorState className="p-4" message={detail.error.message} onRetry={() => void detail.refetch()} />
        : <CaseDetails key={detail.data.id} item={detail.data} company={company} manage={manage} canAct={canAct}
            employeeId={account.data?.employeeId ?? null} changed={changed} />}
    </Dialog>}
    {create && manage && <Dialog title="Initialize offboarding" size="lg" onClose={() => setCreate(false)}>
      <Initialize company={company} saved={async item => {
        setCreate(false)
        open(item.id)
        await changed(item)
      }} />
    </Dialog>}
  </>
}

function CaseDetails({ item, company, manage, canAct, employeeId, changed }: {
  item: OffboardingCase
  company: string
  manage: boolean
  canAct: boolean
  employeeId: string | null
  changed: (item: OffboardingCase) => Promise<void>
}) {
  const requests = usePermission("offboarding.requests.read")
  const contracts = usePermission("personnel.contracts.read")
  const actions = usePermission("employee-relations.actions.read")
  const onboarding = usePermission("onboarding.employees.read")
  const employees = usePermission("employees.read")
  const documentAccess = usePermission("employees.documents.read")
  const documents = employees && documentAccess
  const manpower = usePermission("recruitment.manpower.read")
  const performance = usePermission("performance.evaluations.read")
  const overtime = usePermission("overtime.history.read")
  const attendance = usePermission("timekeeping.applications.read")
  function printSummary() {
    const cleanup = () => document.body.classList.remove("offboarding-printing")
    document.body.classList.add("offboarding-printing")
    window.addEventListener("afterprint", cleanup, { once: true })
    window.print()
  }
  return <>
    <div className="space-y-4 print:hidden">
    <dl className="grid gap-2 sm:grid-cols-2">
      <div><dt className="text-sm text-muted-foreground">Effective separation</dt><dd>{item.effectiveDate}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Clearance target</dt><dd>{item.targetDate}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Checklist</dt><dd>{item.templateName} · revision {item.templateRevision}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Coordinator</dt><dd>{item.coordinator ?? "Unavailable"}</dd></div>
    </dl>
    <div className="flex flex-wrap gap-3">
      {employees && <Link className="text-sm underline" to={"/organization/employees/" + item.employeeId}>Open Employee 201</Link>}
      {documents && <Link className="text-sm underline"
        to={"/organization/employees/" + item.employeeId + "?tab=documents"}>Open Employee Files</Link>}
      {manpower && <Link className="text-sm underline" to="/recruitment/manpower">Open Recruitment manpower requests</Link>}
      {performance && <Link className="text-sm underline"
        to={"/performance/evaluations?" + new URLSearchParams({ employee: item.employeeId, status: "pending" })}>Review pending evaluations</Link>}
      <Button type="button" size="sm" variant="outline" onClick={printSummary}><Printer /> Print clearance summary</Button>
    </div>
    {item.source === "Request" && requests && item.sourceId && <Link className="text-sm underline"
      to={"/offboarding/requests?request=" + item.sourceId}>Open separation request</Link>}
    {item.source === "Contract" && contracts && <Link className="text-sm underline" to="/personnel/contracts">Open Personnel Contracts</Link>}
    {item.source === "DisciplinaryAction" && actions && <Link className="text-sm underline" to="/employee-relations/actions">Open Disciplinary Actions</Link>}
    {item.openOnboarding && <Alert>Open onboarding responsibilities need review.
      {onboarding && <Link className="ml-1 underline" to={"/onboarding/employees?employee=" + item.employeeId}>Review in Onboarding</Link>}
    </Alert>}
    {overtime && <EmployeeOvertimeHistory company={company} employee={item.employeeId} condensed />}
    {attendance && <EmployeeAttendanceHistory company={company} employee={item.employeeId} condensed />}
    <OffboardingLifecycle record={item} company={company} manage={manage} changed={changed} />
    <ClearanceChecklist record={item} company={company} manage={manage} canAct={canAct}
      employeeId={employeeId} changed={changed} />
    <ExitInterviewPanel record={item} company={company} canEdit={manage} changed={changed} />
    </div>
    <section className="offboarding-print-summary hidden space-y-4 text-black print:block" aria-label="Printable clearance summary">
      <h1 className="text-2xl font-semibold">Offboarding clearance summary</h1>
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="font-semibold">Employee</dt><dd>{item.employeeName ?? "Employee"}</dd></div>
        <div><dt className="font-semibold">Status</dt><dd>{item.status}</dd></div>
        <div><dt className="font-semibold">Separation source</dt><dd>{item.source}</dd></div>
        <div><dt className="font-semibold">Last working day</dt><dd>{item.lastWorkingDay}</dd></div>
        <div><dt className="font-semibold">Effective separation</dt><dd>{item.effectiveDate}</dd></div>
        <div><dt className="font-semibold">Clearance target</dt><dd>{item.targetDate}</dd></div>
        <div><dt className="font-semibold">Coordinator</dt><dd>{item.coordinator ?? "Unavailable"}</dd></div>
      </dl>
      <h2 className="text-lg font-semibold">Clearance tasks</h2>
      <table className="w-full border-collapse text-sm">
        <thead><tr><th className="border p-2 text-left">Task</th><th className="border p-2 text-left">Responsible</th>
          <th className="border p-2 text-left">Due</th><th className="border p-2 text-left">Status</th></tr></thead>
        <tbody>{item.tasks.map(task => <tr key={task.id}>
          <td className="border p-2">{task.name}{task.mandatory ? " · Required" : ""}</td>
          <td className="border p-2">{task.assigneeName ?? task.responsibility}</td>
          <td className="border p-2">{task.dueDate}</td>
          <td className="border p-2">{task.status}{task.overdue ? " · Overdue" : ""}</td>
        </tr>)}</tbody>
      </table>
      <p>Clearance progress: {item.completedTasks} completed, {item.waivedTasks} waived, {item.overdueTasks} overdue of {item.totalTasks} tasks.</p>
      {item.obligations.length > 0 && <>
        <h2 className="text-lg font-semibold">Follow-up obligations</h2>
        <ul className="list-disc pl-5">{item.obligations.map(obligation =>
          <li key={obligation.id}>{obligation.kind} · {obligation.status}</li>)}</ul>
      </>}
    </section>
  </>
}

function Initialize({ company, saved }: { company: string; saved: (item: OffboardingCase) => Promise<void> }) {
  const [input, setInput] = useState<OffboardingInput>({
    source: 2, sourceId: null, employeeId: "", reasonId: "", lastWorkingDay: "", effectiveDate: "",
    targetDate: "", coordinatorId: "", templateId: null, authorization: null,
  })
  const options = useQuery({ queryKey: ["offboarding", company, "case-options"], queryFn: ({ signal }) => api.options(company, signal) })
  const templates = useQuery({
    queryKey: ["offboarding", company, "applicable", input.employeeId, input.reasonId],
    enabled: !!input.employeeId && !!input.reasonId,
    queryFn: ({ signal }) => api.templates(company, input.employeeId, input.reasonId, signal),
  })
  const selected = input.templateId || templates.data?.find(x => x.suggested)?.id || ""
  const mutation = useMutation({ mutationFn: async () => saved(await api.initialize(company, { ...input, templateId: selected || null })) })
  const update = (partial: Partial<OffboardingInput>) => setInput(previous => ({ ...previous, ...partial }))
  function submit(event: FormEvent) { event.preventDefault(); mutation.mutate() }
  if (options.isPending) return <LoadingState className="p-0">Loading sources…</LoadingState>
  if (options.error) return <Alert variant="destructive">{options.error.message}</Alert>
  function selectSource(value: string) {
    const source = options.data?.sources.find(item => item.id === value)
    update({ sourceId: value || null, employeeId: source?.employeeId ?? "", reasonId: source?.reasonId ?? "",
      lastWorkingDay: source?.lastWorkingDay ?? source?.date ?? "", effectiveDate: source?.date ?? "", templateId: null })
  }

  return <form className="grid gap-3" onSubmit={submit}>
    {(mutation.error || templates.error) && <Alert variant="destructive">{(mutation.error ?? templates.error)?.message}</Alert>}
    <FormField label="Source">
      <Select value={input.source} onChange={e => {
      update({ source: Number(e.target.value) })
      selectSource("")
    }}>
      {kinds.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}
    </Select>
    </FormField>
    {input.source === 1 ? <FormField label="Employee">
      <SearchableSelect required value={input.employeeId}
      onValueChange={nextValue => update({ employeeId: nextValue, templateId: null })} aria-label="Employee"
      placeholder="Select employee"
      options={options.data.employees.map(x => ({ value: x.id, label: x.name }))} />
    </FormField> : <FormField label="Source record">
        <SearchableSelect required value={input.sourceId ?? ""} onValueChange={nextValue => selectSource(nextValue)}
      aria-label="Source record" placeholder="Select source"
      options={options.data.sources.filter(x => x.kind === input.source).map(x => ({ value: x.id, label: `${options.data.employees.find(e => e.id === x.employeeId)?.name} · ${x.name}` }))} />
      </FormField>}
    {input.source !== 2 && <>
      <FormField label="Separation type">
        <SearchableSelect required value={input.reasonId}
        onValueChange={nextValue => update({ reasonId: nextValue, templateId: null })} aria-label="Separation type"
        placeholder="Select type"
        options={options.data.reasons.map(x => ({ value: x.id, label: x.name }))} />
      </FormField>
      <FormField label="Independent authority reference">
        <Input required maxLength={2000} value={input.authorization ?? ""}
        onChange={e => update({ authorization: e.target.value })} />
      </FormField>
    </>}
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label="Last working day">
        <Input type="date" required readOnly={input.source === 2} value={input.lastWorkingDay} onChange={e => update({ lastWorkingDay: e.target.value })} />
      </FormField>
      <FormField label="Effective date">
        <Input type="date" required readOnly={input.source === 2} min={input.lastWorkingDay} value={input.effectiveDate} onChange={e => update({ effectiveDate: e.target.value })} />
      </FormField>
    </div>
    <FormField label="Clearance target date">
      <Input required type="date" min={input.lastWorkingDay} value={input.targetDate} onChange={e => update({ targetDate: e.target.value })} />
    </FormField>
    <FormField label="Coordinator">
      <SearchableSelect required value={input.coordinatorId} onValueChange={nextValue => update({ coordinatorId: nextValue })}
      aria-label="Coordinator" placeholder="Select coordinator"
      options={options.data.employees.map(x => ({ value: x.id, label: x.name }))} />
    </FormField>
    <FormField label="Clearance template">
      <SearchableSelect required value={selected} onValueChange={nextValue => update({ templateId: nextValue || null })}
      aria-label="Clearance template" placeholder="Select template"
      options={templates.data?.map(x => ({ value: x.id, label: `${x.name}${x.suggested ? " (suggested)" : ""}` }))} />
    </FormField>
    <Button type="submit" className="justify-self-end" disabled={mutation.isPending || !selected}>Initialize clearance</Button>
  </form>
}
