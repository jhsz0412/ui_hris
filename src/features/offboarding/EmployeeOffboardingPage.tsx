import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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
  return <div className="space-y-5"><PageHeader title="Employee Offboarding" />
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
  const [create, setCreate] = useState(manage && params.get("view") === "new")
  const client = useQueryClient()
  const key = ["offboarding", company, "cases"]
  const list = useQuery({ queryKey: [...key, "list", employee], queryFn: ({ signal }) => api.list(company, employee, signal) })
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
    <DirectorySurface title={employee ? "Employee separation history" : "Clearance records"}
      toolbar={manage && <Button onClick={() => setCreate(true)}>Initialize offboarding</Button>}>
      {list.isPending ? <p role="status" className="p-4">Loading employee records…</p>
        : list.error ? <Alert variant="destructive">{list.error.message}</Alert>
        : !list.data.length ? <p className="p-4">No employee offboarding records.</p>
        : <DirectoryRows label="Employee offboarding" rows={list.data} columns={[
          { key: "employee", label: "Employee", primary: true, cell: item => <Button variant="link" onClick={() => open(item.id)}>{item.employeeName ?? "Employee"}</Button> },
          { key: "date", label: "Effective date", cell: item => item.effectiveDate },
          { key: "target", label: "Clearance target", cell: item => item.targetDate },
          { key: "progress", label: "Clearance", cell: item => <>{item.completedTasks + item.waivedTasks}/{item.totalTasks} resolved{item.overdueTasks > 0 && " · " + item.overdueTasks + " overdue"}</> },
          { key: "status", label: "Status", cell: item => item.status },
        ]} />}
    </DirectorySurface>
    {manage && <section className="space-y-2 rounded-lg border p-4" aria-label="Due separations">
      <h2 className="font-semibold">Due effective separations</h2>
      {due.isPending ? <p role="status">Loading due separations…</p>
        : due.error ? <Alert variant="destructive">{due.error.message}</Alert>
        : !due.data.length ? <p className="text-sm text-muted-foreground">No approved separations are due for execution.</p>
        : <ul className="space-y-2">{due.data.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3">
          <span>{item.employeeName ?? "Employee"} · effective {item.effectiveDate}</span>
          <Button size="sm" variant="outline" onClick={() => open(item.id)}>Review execution</Button>
        </li>)}</ul>}
    </section>}
    {id && <Dialog title={detail.data?.employeeName ?? "Offboarding details"} size="xl" onClose={() => open()}>
      {detail.isPending ? <p role="status">Loading clearance…</p> : detail.error ? <Alert variant="destructive">{detail.error.message}</Alert>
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
  return <div className="space-y-4">
    <dl className="grid gap-2 sm:grid-cols-2">
      <div><dt className="text-sm text-muted-foreground">Effective separation</dt><dd>{item.effectiveDate}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Clearance target</dt><dd>{item.targetDate}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Checklist</dt><dd>{item.templateName} · revision {item.templateRevision}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Coordinator</dt><dd>{item.coordinator ?? "Unavailable"}</dd></div>
    </dl>
    {item.source === "Request" && requests && item.sourceId && <Link className="text-sm underline"
      to={"/offboarding/requests?request=" + item.sourceId}>Open separation request</Link>}
    {item.source === "Contract" && contracts && <Link className="text-sm underline" to="/personnel/contracts">Open Personnel Contracts</Link>}
    {item.source === "DisciplinaryAction" && actions && <Link className="text-sm underline" to="/employee-relations/actions">Open Disciplinary Actions</Link>}
    {item.openOnboarding && <Alert>Open onboarding responsibilities need review.
      {onboarding && <Link className="ml-1 underline" to={"/onboarding/employees?employee=" + item.employeeId}>Review in Onboarding</Link>}
    </Alert>}
    <OffboardingLifecycle record={item} company={company} manage={manage} changed={changed} />
    <ClearanceChecklist record={item} company={company} manage={manage} canAct={canAct}
      employeeId={employeeId} changed={changed} />
    <ExitInterviewPanel record={item} company={company} canEdit={manage} changed={changed} />
  </div>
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
  if (options.isPending) return <p role="status">Loading sources…</p>
  if (options.error) return <Alert variant="destructive">{options.error.message}</Alert>
  function selectSource(value: string) {
    const source = options.data?.sources.find(item => item.id === value)
    update({ sourceId: value || null, employeeId: source?.employeeId ?? "", reasonId: source?.reasonId ?? "",
      lastWorkingDay: source?.lastWorkingDay ?? source?.date ?? "", effectiveDate: source?.date ?? "", templateId: null })
  }

  return <form className="grid gap-3" onSubmit={submit}>
    {(mutation.error || templates.error) && <Alert variant="destructive">{(mutation.error ?? templates.error)?.message}</Alert>}
    <label className="grid gap-1">Source<Select value={input.source} onChange={e => {
      update({ source: Number(e.target.value) })
      selectSource("")
    }}>
      {kinds.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}
    </Select></label>
    {input.source === 1 ? <label className="grid gap-1">Employee<Select required value={input.employeeId}
      onChange={e => update({ employeeId: e.target.value, templateId: null })}>
      <option value="">Select employee</option>{options.data.employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
    </Select></label> : <label className="grid gap-1">Source record<Select required value={input.sourceId ?? ""} onChange={e => selectSource(e.target.value)}>
      <option value="">Select source</option>{options.data.sources.filter(x => x.kind === input.source).map(x => <option key={x.id} value={x.id}>
        {options.data.employees.find(e => e.id === x.employeeId)?.name} · {x.name}
      </option>)}
    </Select></label>}
    {input.source !== 2 && <>
      <label className="grid gap-1">Separation type<Select required value={input.reasonId}
        onChange={event => update({ reasonId: event.target.value, templateId: null })}>
        <option value="">Select type</option>{options.data.reasons.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
      </Select></label>
      <label className="grid gap-1">Independent authority reference<Input required maxLength={2000} value={input.authorization ?? ""}
        onChange={e => update({ authorization: e.target.value })} /></label>
    </>}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1">Last working day<Input type="date" required readOnly={input.source === 2} value={input.lastWorkingDay} onChange={e => update({ lastWorkingDay: e.target.value })} /></label>
      <label className="grid gap-1">Effective date<Input type="date" required readOnly={input.source === 2} min={input.lastWorkingDay} value={input.effectiveDate} onChange={e => update({ effectiveDate: e.target.value })} /></label>
    </div>
    <label className="grid gap-1">Clearance target date<Input required type="date" min={input.lastWorkingDay} value={input.targetDate} onChange={e => update({ targetDate: e.target.value })} /></label>
    <label className="grid gap-1">Coordinator<Select required value={input.coordinatorId} onChange={e => update({ coordinatorId: e.target.value })}>
      <option value="">Select coordinator</option>{options.data.employees.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
    </Select></label>
    <label className="grid gap-1">Clearance template<Select required value={selected} onChange={e => update({ templateId: e.target.value || null })}>
      <option value="">Select template</option>{templates.data?.map(x => <option key={x.id} value={x.id}>{x.name}{x.suggested && " (suggested)"}</option>)}
    </Select></label>
    <Button type="submit" className="justify-self-end" disabled={mutation.isPending || !selected}>Initialize clearance</Button>
  </form>
}
