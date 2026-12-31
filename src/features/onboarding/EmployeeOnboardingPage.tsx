import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router-dom"
import CompletionActions from "./CompletionActions"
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
import { onboardingApi as api, type OnboardingRecord } from "./onboarding-api"

export default function EmployeeOnboardingPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const write = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const manage = usePermission("onboarding.employees.manage")
  return <div className="space-y-6">
    <PageHeader title="Employee Onboarding" />
    {company ? <Workspace key={company + ":" + generation} company={company} manage={manage && company === write} />
      : <Alert>Select one company to view employee onboarding.</Alert>}
  </div>
}

function Workspace({ company, manage }: { company: string; manage: boolean }) {
  const [search, setSearch] = useSearchParams()
  const account = useAccount()
  const canReadOffers = usePermission("recruitment.offers.read")
  const canAct = usePermission("onboarding.tasks.act") || manage
  const writeCompany = useWriteCompanyId()
  const [initializing, setInitializing] = useState(manage && search.get("view") === "new")
  const id = search.get("record")
  const client = useQueryClient()
  const key = ["onboarding", company, "employees"]
  const employee = search.get("employee")
  const status = search.get("status") ?? "all"
  const [term, setTerm] = useState("")
  const list = useQuery({ queryKey: [...key, "list", employee], queryFn: ({ signal }) => api.records(company, signal, employee) })
  const rows = list.data?.filter(row => {
    const active = row.status === "NotStarted" || row.status === "InProgress"
    return (row.employeeName ?? "").toLowerCase().includes(term.trim().toLowerCase()) && (
      status === "all" || status === "active" && active || status === "completed" && row.status === "Completed" ||
      status === "cancelled" && row.status === "Cancelled" ||
      status === "pending" && active && row.totalTasks > row.completedTasks + row.waivedTasks ||
      status === "overdue" && row.overdueTasks > 0)
  }) ?? []
  const detail = useQuery({
    queryKey: [...key, id], enabled: !!id,
    queryFn: ({ signal }) => api.record(company, id!, signal),
  })
  const openRecord = (record?: string) => setSearch(params => {
    params.delete("view")
    if (record) params.set("record", record)
    else params.delete("record")
    return params
  })
  async function changed(updated: OnboardingRecord) {
    client.setQueryData([...key, updated.id], updated)
    await client.invalidateQueries({ queryKey: ["onboarding", company] })
  }
  return <>
    <DirectorySurface title={employee ? "Employee onboarding history" : "Onboarding records"} toolbar={<div className="flex flex-wrap items-center gap-2">
      <Input className="w-full sm:w-52" aria-label="Search employees" placeholder="Search employees" value={term} onChange={event => setTerm(event.target.value)} />
      <Select aria-label="Filter onboarding records" value={status} onChange={event => setSearch(params => {
        params.set("status", event.target.value)
        return params
      })}>
        <option value="all">All records</option><option value="active">Active</option><option value="completed">Completed</option>
        <option value="cancelled">Cancelled</option><option value="pending">Pending tasks</option><option value="overdue">Overdue tasks</option>
      </Select>
      {manage && <Button onClick={() => setInitializing(true)}>Initialize onboarding</Button>}
    </div>}>
      {list.isPending ? <LoadingState rows={3}>Loading onboarding…</LoadingState>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : rows.length === 0 ? <div className="p-4"><EmptyState title="No onboarding records match these filters." /></div>
        : <DirectoryRows label="Employee onboarding" rows={rows} columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => <Button variant="link" onClick={() => openRecord(row.id)}>{row.employeeName ?? "Employee record"}</Button> },
          { key: "status", label: "Status", cell: row => row.status === "NotStarted" ? "Not started" : row.status },
          { key: "progress", label: "Progress", cell: row => <>{row.completedTasks}/{row.totalTasks} completed{row.waivedTasks > 0 && " · " + row.waivedTasks + " waived"}</> },
          { key: "date", label: "Target date", cell: row => row.targetDate },
          { key: "coordinator", label: "Coordinator", cell: row => row.coordinatorName ?? "Unavailable" },
        ]} />}
    </DirectorySurface>
    {id && <Dialog title={detail.data?.employeeName ?? "Onboarding details"} onClose={() => openRecord()} size="xl">
      {detail.isPending ? <LoadingState className="p-0">Loading details…</LoadingState>
        : detail.error ? <ErrorState className="p-4" message={detail.error.message} onRetry={() => void detail.refetch()} />
        : <div className="space-y-4">
          <dl className="grid gap-2 sm:grid-cols-2">
            <div><dt className="text-sm text-muted-foreground">Employment start</dt><dd>{detail.data.startDate}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Target date</dt><dd>{detail.data.targetDate}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Checklist</dt><dd>{detail.data.templateName} · revision {detail.data.templateRevision}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Coordinator</dt><dd>{detail.data.coordinatorName ?? "Unavailable"}</dd></div>
          </dl>
          {detail.data.offerId && canReadOffers && <Link to={"/recruitment/offers?offer=" + detail.data.offerId} className="text-sm underline">View accepted offer</Link>}
          <Checklist key={detail.data.id} record={detail.data} company={company} manage={manage}
            employeeId={account.data?.employeeId} canAct={canAct && writeCompany === company}
            changed={changed} />
          {manage && <CompletionActions key={detail.data.id} company={company} record={detail.data} changed={changed} />}
        </div>}
    </Dialog>}
    {initializing && manage && <Dialog title="Initialize onboarding" onClose={() => setInitializing(false)}>
      <InitializationForm company={company} onCreated={async record => {
        setInitializing(false)
        openRecord(record)
        await client.invalidateQueries({ queryKey: ["onboarding", company] })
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

  if (options.isPending) return <LoadingState className="p-0">Loading hiring options…</LoadingState>
  if (options.error) return <Alert variant="destructive">{options.error.message}</Alert>
  return <form onSubmit={submit} className="grid gap-3">
    {(mutation.error || applicable.error) && <Alert variant="destructive">{(mutation.error ?? applicable.error)?.message}</Alert>}
    <FormField label="Hiring source">
      <Select value={source} onChange={event => {
      setSource(event.target.value as typeof source)
      setSelected("")
      setTemplate("")
    }}>
      <option value="recruitment">Completed Recruitment hire</option><option value="direct">Direct hire</option>
    </Select>
    </FormField>
    <FormField label="Employee">
      <SearchableSelect required value={selected} onValueChange={nextValue => { setSelected(nextValue); setTemplate("") }}
      aria-label="Employee" placeholder="Select employee"
      options={source === "recruitment" ? options.data.hires.map(item => ({ value: item.offerId, label: `${item.employee.name} · ${item.reference}` })) : options.data.employees.map(item => ({ value: item.id, label: item.name }))} />
    </FormField>
    {source === "recruitment" && !options.data.hires.length && <p className="text-sm text-muted-foreground">No completed Recruitment hires are awaiting onboarding.</p>}
    {employee && <p className="text-sm">Employment start {employee.startDate}</p>}
    <FormField label="Template">
      <SearchableSelect required disabled={!applicable.data?.length} value={selection}
      onValueChange={nextValue => setTemplate(nextValue)} aria-label="Template" placeholder="Select a template"
      options={applicable.data?.map(item => ({ value: item.id, label: `${item.name}${item.suggested ? " (suggested)" : ""}` }))} />
    </FormField>
    {employee && applicable.isSuccess && !applicable.data.length && <Alert>No active templates apply to this employee.</Alert>}
    <FormField label="Coordinator">
      <SearchableSelect required value={coordinatorId} onValueChange={nextValue => setCoordinator(nextValue)}
      aria-label="Coordinator" placeholder="Select coordinator"
      options={options.data.employees.map(item => ({ value: item.id, label: item.name }))} />
    </FormField>
    <FormField label="Target completion date">
      <Input type="date" required min={employee?.startDate} value={targetDate} onChange={event => setTarget(event.target.value)} />
    </FormField>
    <Button type="submit" className="justify-self-end" disabled={!employee || !selection || mutation.isPending}>Initialize onboarding</Button>
  </form>
}
