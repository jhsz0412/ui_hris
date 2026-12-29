import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useAccount, usePermission } from "@/features/auth/hooks/use-account"
import Checklist from "./Checklist"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { onboardingApi as api } from "./onboarding-api"

export default function EmployeeOnboardingPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const write = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const manage = usePermission("onboarding.employees.manage")
  return <div className="space-y-5">
    <PageHeader title="Employee Onboarding" />
    {company ? <Workspace key={company + ":" + generation} company={company} manage={manage && company === write} />
      : <Alert>Select one company to view employee onboarding.</Alert>}
  </div>
}

function Workspace({ company, manage }: { company: string; manage: boolean }) {
  const [search, setSearch] = useSearchParams()
  const account = useAccount()
  const canAct = usePermission("onboarding.tasks.act") || manage
  const writeCompany = useWriteCompanyId()
  const [initializing, setInitializing] = useState(manage && search.get("view") === "new")
  const id = search.get("record")
  const client = useQueryClient()
  const key = ["onboarding", company, "employees"]
  const list = useQuery({ queryKey: key, queryFn: ({ signal }) => api.records(company, signal) })
  const detail = useQuery({
    queryKey: [...key, id], enabled: !!id,
    queryFn: ({ signal }) => api.record(company, id!, signal),
  })
  const openRecord = (record?: string) => setSearch(record ? { record } : {})
  return <>
    <DirectorySurface title="Onboarding records" toolbar={manage && <Button onClick={() => setInitializing(true)}>Initialize onboarding</Button>}>
      {list.isPending ? <p role="status" className="p-4">Loading onboarding…</p>
        : list.error ? <Alert variant="destructive">{list.error.message}</Alert>
        : list.data.length === 0 ? <p className="p-4">No employee onboarding records.</p>
        : <DirectoryRows label="Employee onboarding" rows={list.data} columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => <Button variant="link" onClick={() => openRecord(row.id)}>{row.employeeName ?? "Employee record"}</Button> },
          { key: "status", label: "Status", cell: row => row.status === "NotStarted" ? "Not started" : row.status },
          { key: "date", label: "Target date", cell: row => row.targetDate },
          { key: "coordinator", label: "Coordinator", cell: row => row.coordinatorName ?? "Unavailable" },
        ]} />}
    </DirectorySurface>
    {id && <Dialog title={detail.data?.employeeName ?? "Onboarding details"} onClose={() => openRecord()} size="xl">
      {detail.isPending ? <p role="status">Loading details…</p>
        : detail.error ? <Alert variant="destructive">{detail.error.message}</Alert>
        : <div className="space-y-4">
          <dl className="grid gap-2 sm:grid-cols-2">
            <div><dt className="text-sm text-muted-foreground">Employment start</dt><dd>{detail.data.startDate}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Target date</dt><dd>{detail.data.targetDate}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Checklist</dt><dd>{detail.data.templateName} · revision {detail.data.templateRevision}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Coordinator</dt><dd>{detail.data.coordinatorName ?? "Unavailable"}</dd></div>
          </dl>
          <Checklist key={detail.data.id} record={detail.data} company={company} manage={manage}
            employeeId={account.data?.employeeId} canAct={canAct && writeCompany === company}
            changed={async updated => {
              client.setQueryData([...key, updated.id], updated)
              await client.invalidateQueries({ queryKey: key })
            }} />
        </div>}
    </Dialog>}
    {initializing && manage && <Dialog title="Initialize onboarding" onClose={() => setInitializing(false)}>
      <InitializationForm company={company} onCreated={async record => {
        setInitializing(false)
        openRecord(record)
        await client.invalidateQueries({ queryKey: key })
      }} />
    </Dialog>}
  </>
}

function InitializationForm({ company, onCreated }: { company: string; onCreated: (record: string) => Promise<void> }) {
  const [source, setSource] = useState<"recruitment" | "direct">("recruitment")
  const [selected, setSelected] = useState("")
  const [coordinatorId, setCoordinator] = useState("")
  const [templateId, setTemplate] = useState("")
  const [targetDate, setTarget] = useState("")
  const options = useQuery({
    queryKey: ["onboarding", company, "initialization"],
    queryFn: ({ signal }) => api.initialization(company, signal),
    staleTime: 0,
  })
  const hire = source === "recruitment" ? options.data?.hires.find(item => item.offerId === selected) : undefined
  const employee = hire?.employee ?? (source === "direct" ? options.data?.employees.find(item => item.id === selected) : undefined)
  const applicable = useQuery({
    queryKey: ["onboarding", company, "applicable", employee?.id], enabled: !!employee,
    queryFn: ({ signal }) => api.applicable(company, employee!.id, signal),
  })
  const selection = templateId || applicable.data?.find(item => item.suggested)?.id || ""
  const mutation = useMutation({ mutationFn: async () => {
    if (!employee) return
    const record = await api.initialize(company, {
      employeeId: employee.id, offerId: hire?.offerId ?? null, templateId: selection, coordinatorId, targetDate,
    })
    await onCreated(record.id)
  } })
  function submit(event: FormEvent) {
    event.preventDefault()
    mutation.mutate()
  }

  if (options.isPending) return <p role="status">Loading hiring options…</p>
  if (options.error) return <Alert variant="destructive">{options.error.message}</Alert>
  return <form onSubmit={submit} className="grid gap-3">
    {(mutation.error || applicable.error) && <Alert variant="destructive">{(mutation.error ?? applicable.error)?.message}</Alert>}
    <label className="grid gap-1">Hiring source<Select value={source} onChange={event => {
      setSource(event.target.value as typeof source)
      setSelected("")
      setTemplate("")
    }}>
      <option value="recruitment">Completed Recruitment hire</option><option value="direct">Direct hire</option>
    </Select></label>
    <label className="grid gap-1">Employee<Select required value={selected} onChange={event => { setSelected(event.target.value); setTemplate("") }}>
      <option value="">Select employee</option>
      {source === "recruitment" ? options.data.hires.map(item => <option value={item.offerId} key={item.offerId}>{item.employee.name} · {item.reference}</option>)
        : options.data.employees.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
    </Select></label>
    {source === "recruitment" && !options.data.hires.length && <p className="text-sm text-muted-foreground">No completed Recruitment hires are awaiting onboarding.</p>}
    {employee && <p className="text-sm">Employment start {employee.startDate}</p>}
    <label className="grid gap-1">Template<Select required disabled={!applicable.data?.length} value={selection} onChange={event => setTemplate(event.target.value)}>
      <option value="">Select a template</option>
      {applicable.data?.map(item => <option key={item.id} value={item.id}>{item.name}{item.suggested && " (suggested)"}</option>)}
    </Select></label>
    {employee && applicable.isSuccess && !applicable.data.length && <Alert>No active templates apply to this employee.</Alert>}
    <label className="grid gap-1">Coordinator<Select required value={coordinatorId} onChange={event => setCoordinator(event.target.value)}>
      <option value="">Select coordinator</option>{options.data.employees.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </Select></label>
    <label className="grid gap-1">Target completion date<Input type="date" required min={employee?.startDate} value={targetDate} onChange={event => setTarget(event.target.value)} /></label>
    <Button className="justify-self-end" disabled={!employee || !selection || mutation.isPending}>Initialize onboarding</Button>
  </form>
}
