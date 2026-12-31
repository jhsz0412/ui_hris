import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { DeadlineFields, DeadlineSummary, PerformanceHistory } from "./PeriodFields"
import { periodsApi as api, type Period, type PeriodAction, type PeriodInput } from "./periods-api"
import type { PerformanceChoice } from "./templates-api"

const states = ["", "Draft", "Open", "In review", "Closed", "Cancelled"]
type Panel = "new" | { action: "edit" | "view" | "assign" | PeriodAction; period: Period }

export default function PeriodsPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const manage = usePermission("performance.periods.manage")
  const assign = usePermission("performance.evaluations.manage")
  const canViewEvaluations = usePermission("performance.evaluations.read")

  return <div className="space-y-6">
    <PageHeader title="Evaluation Periods" />
    {company ? <PeriodsWorkspace key={company + ":" + generation} company={company}
      manage={manage && company === writable} assign={assign && company === writable} canViewEvaluations={canViewEvaluations} />
      : <Alert>Select one company to view its evaluation periods.</Alert>}
  </div>
}

function PeriodsWorkspace({ company, manage, assign, canViewEvaluations }: {
  company: string; manage: boolean; assign: boolean; canViewEvaluations: boolean
}) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const [filter, setFilter] = useState("")
  const client = useQueryClient()
  const key = ["performance", company, "periods"]
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api.list(company, signal) })
  const changed = async () => {
    setPanel(null)
    await client.invalidateQueries({ queryKey: ["performance", company] })
  }
  const rows = query.data?.filter(x => !filter || x.status === Number(filter)) ?? []

  return <>
    <DirectorySurface title="Periods" toolbar={<div className="flex flex-wrap gap-2">
      <Select aria-label="Filter by period status" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">All statuses</option>
        {states.slice(1).map((state, index) => <option key={state} value={index + 1}>{state}</option>)}
      </Select>
      {manage && <Button onClick={() => setPanel("new")}>New period</Button>}
    </div>}>
      {query.error ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} />
        : query.isPending ? <LoadingState rows={3}>Loading evaluation periods…</LoadingState>
        : !rows.length ? <div className="p-4"><EmptyState title="No evaluation periods match this view." /></div>
        : <DirectoryRows label="Evaluation periods" rows={rows} columns={[
          { key: "name", label: "Period", primary: true, cell: row => row.name },
          { key: "coverage", label: "Coverage", cell: row => `${row.coverageStart} to ${row.coverageEnd}` },
          { key: "status", label: "Status", cell: row => states[row.status] },
          { key: "progress", label: "Assignments", cell: row => <>{row.assigned} assigned{row.cancelled ? ` · ${row.cancelled} cancelled` : ""}</> },
          { key: "actions", label: "Actions", actions: true, cell: row => <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setPanel({ action: "view", period: row })}>Details</Button>
            {manage && row.status === 1 && <Button variant="outline" onClick={() => setPanel({ action: "edit", period: row })}>Edit</Button>}
            {assign && row.status === 2 && <Button onClick={() => setPanel({ action: "assign", period: row })}>Assign employees</Button>}
            {canViewEvaluations && <Link className="text-sm underline" to={"/performance/evaluations?period=" + row.id}>Evaluations</Link>}
          </div> },
        ]} />}
    </DirectorySurface>
    {panel && <Dialog title={panel === "new" ? "New evaluation period" : panel.period.name} size="lg" onClose={() => setPanel(null)}>
      {panel === "new" || panel.action === "edit" ?
        <PeriodEditor company={company} period={panel === "new" ? undefined : panel.period} changed={changed} />
        : panel.action === "assign" ? <AssignmentEditor company={company} period={panel.period} changed={changed} />
        : panel.action === "view" ? <PeriodDetails company={company} period={panel.period} manage={manage}
          choose={action => setPanel({ action, period: panel.period })} />
        : <PeriodCommand company={company} period={panel.period} action={panel.action} changed={changed} />}
    </Dialog>}
  </>
}

function PeriodEditor({ company, period, changed }: { company: string; period?: Period; changed: () => Promise<void> }) {
  const [draft, setDraft] = useState<PeriodInput>(period ?? {
    name: "", coverageStart: "", coverageEnd: "", templateRevisionId: "", departmentId: null, positionId: null, employmentTypeId: null,
    deadlines: { goalSetting: "", selfAssessment: "", supervisor: "", finalReview: "" },
  })
  const query = useQuery({ queryKey: ["performance", company, "periods", "options"], queryFn: ({ signal }) => api.options(company, signal) })
  const mutation = useMutation({ mutationFn: () => api.save(company, draft, period), onSuccess: changed })
  const update = (value: Partial<PeriodInput>) => setDraft(previous => ({ ...previous, ...value }))
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading period options…</LoadingState>
  const options = query.data.applicability
  const template = query.data.templates.find(x => x.revisionId === draft.templateRevisionId)
  const positions = options.positions.filter(x => !draft.departmentId ||
    options.assignments.some(a => a.positionId === x.id && a.departmentId === draft.departmentId))
  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {!query.data.templates.length && <Alert>Publish an evaluation template before configuring a period.</Alert>}
    <fieldset className="space-y-4" disabled={mutation.isPending}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Period name">
          <Input required maxLength={150} value={draft.name} onChange={e => update({ name: e.target.value })} />
        </FormField>
        <FormField label="Published template">
          <Select required value={draft.templateRevisionId} onChange={e => {
          const selected = query.data.templates.find(x => x.revisionId === e.target.value)
          update({ templateRevisionId: e.target.value, departmentId: selected?.departmentId ?? null,
            positionId: selected?.positionId ?? null, employmentTypeId: selected?.employmentTypeId ?? null })
        }}>
          <option value="">Select a template…</option>
          {!template && draft.templateRevisionId && <option value={draft.templateRevisionId}>Previously selected revision</option>}
          {query.data.templates.map(t => <option key={t.revisionId} value={t.revisionId}>{t.name} · {t.evaluationType} · r{t.number}</option>)}
        </Select>
        </FormField>
        <FormField label="Coverage start">
          <Input required type="date" value={draft.coverageStart} onChange={e => update({ coverageStart: e.target.value })} />
        </FormField>
        <FormField label="Coverage end">
          <Input required type="date" min={draft.coverageStart} value={draft.coverageEnd} onChange={e => update({ coverageEnd: e.target.value })} />
        </FormField>
        <Eligibility label="Department" value={draft.departmentId} choices={options.departments} locked={!!template?.departmentId}
          change={departmentId => update({ departmentId, positionId: template?.positionId ?? null })} />
        <Eligibility label="Position" value={draft.positionId} choices={positions} locked={!!template?.positionId} change={positionId => update({ positionId })} />
        <Eligibility label="Employment type" value={draft.employmentTypeId} choices={options.employmentTypes}
          locked={!!template?.employmentTypeId} change={employmentTypeId => update({ employmentTypeId })} />
      </div>
      <DeadlineFields deadlines={draft.deadlines} change={deadlines => update({ deadlines })} />
      <Button type="submit" disabled={mutation.isPending || !query.data.templates.length}>Save draft</Button>
    </fieldset>
  </form>
}

function Eligibility({ label, value, choices, locked, change }: {
  label: string; value: string | null; choices: PerformanceChoice[]; locked: boolean; change: (id: string | null) => void
}) {
  return <FormField label={label}>
    <Select disabled={locked} value={value ?? ""} onChange={e => change(e.target.value || null)}>
    <option value="">Any</option>
    {choices.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
  </Select>
  </FormField>
}

const actionNames: Record<PeriodAction, string> = {
  open: "Open period", review: "Move to review", close: "Close period", cancel: "Cancel period", extend: "Extend deadlines",
}

function PeriodDetails({ company, period, manage, choose }: { company: string; period: Period; manage: boolean; choose: (action: PeriodAction) => void }) {
  const history = useQuery({ queryKey: ["performance", company, "periods", period.id, "history"], queryFn: ({ signal }) => api.history(company, period.id, signal) })
  const actions: PeriodAction[] = period.status === 1 ? ["open", "cancel"]
    : period.status === 2 ? ["review", "extend", "cancel"]
    : period.status === 3 ? ["close", "extend", "cancel"] : []
  return <div className="space-y-4">
    <p>{states[period.status]} · {period.coverageStart} to {period.coverageEnd}</p>
    <DeadlineSummary deadlines={period.deadlines} />
    {manage && <div className="flex flex-wrap gap-2">{actions.map(action =>
      <Button key={action} variant="outline" onClick={() => choose(action)}>{actionNames[action]}</Button>)}</div>}
    <h3 className="text-base font-medium">Period history</h3>
    {history.error ? <ErrorState className="p-4" message={history.error.message} onRetry={() => void history.refetch()} />
      : history.data ? <PerformanceHistory events={history.data} /> : <LoadingState className="p-0">Loading history…</LoadingState>}
  </div>
}

function PeriodCommand({ company, period, action, changed }: {
  company: string; period: Period; action: PeriodAction; changed: () => Promise<void>
}) {
  const [reason, setReason] = useState("")
  const [deadlines, setDeadlines] = useState(period.deadlines)
  const mutation = useMutation({
    mutationFn: () => api.action(company, period, action, reason || undefined, action === "extend" ? deadlines : undefined),
    onSuccess: changed,
  })
  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {action === "cancel" && <Alert>Cancelling also cancels outstanding assignments in this period.</Alert>}
    {action === "extend" && <DeadlineFields deadlines={deadlines} change={setDeadlines} />}
    {(action === "extend" || action === "cancel") && <FormField label="Reason">
      <Input required maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />
    </FormField>}
    <Button type="submit" disabled={mutation.isPending}>{actionNames[action]}</Button>
  </form>
}

function AssignmentEditor({ company, period, changed }: { company: string; period: Period; changed: () => Promise<void> }) {
  const [selected, setSelected] = useState<string[]>([])
  const [term, setTerm] = useState("")
  const [distinct, setDistinct] = useState(false)
  const [probationary, setProbationary] = useState(false)
  const [reason, setReason] = useState("")
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID())
  const query = useQuery({ queryKey: ["performance", company, "periods", period.id, "candidates"], queryFn: ({ signal }) => api.candidates(company, period.id, signal) })
  const mutation = useMutation({
    mutationFn: () => api.assign(company, period, selected, distinct ? requestKey : undefined, distinct ? reason : undefined),
    onSuccess: changed,
  })
  const rows = query.data?.filter(x => (!probationary || x.probationary) &&
    [x.name, x.employeeNumber, x.department].some(value => value.toLowerCase().includes(term.trim().toLowerCase()))) ?? []
  const available = rows.filter(x => x.reviewerName && (distinct || !x.alreadyAssigned))

  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {query.error && <Alert variant="destructive">{query.error.message}</Alert>}
    <fieldset disabled={mutation.isPending} className="space-y-4">
      <label className="flex items-center gap-2"><Checkbox checked={distinct} onChange={e => {
        setDistinct(e.target.checked); setSelected([]); setRequestKey(crypto.randomUUID())
      }} />Authorize a distinct evaluation for one employee</label>
      {distinct && <FormField label="Reason">
        <Input required maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />
      </FormField>}
      <Input aria-label="Filter eligible employees" placeholder="Search employee or department" value={term} onChange={e => setTerm(e.target.value)} />
      <label className="flex items-center gap-2"><Checkbox checked={probationary}
        onChange={e => setProbationary(e.target.checked)} />Show probationary employees</label>
      {!distinct && <Button variant="outline" disabled={!available.length || available.length > 250}
        onClick={() => setSelected(available.map(x => x.id))}>Select eligible results</Button>}
      {query.isPending ? <LoadingState className="p-0">Loading eligible employees…</LoadingState>
        : !rows.length ? <p>No eligible employees match this view.</p>
        : <div className="max-h-80 divide-y overflow-y-auto rounded-lg border">
          {rows.map(row => <label key={row.id} className="flex items-start gap-3 p-3">
            <input className="mt-1" type={distinct ? "radio" : "checkbox"} name={distinct ? "distinct-employee" : undefined}
              disabled={!row.reviewerName || (!distinct && row.alreadyAssigned)} checked={selected.includes(row.id)}
              onChange={e => setSelected(current => distinct ? [row.id] : e.target.checked ? [...current, row.id] : current.filter(x => x !== row.id))} />
            <span>{row.employeeNumber} · {row.name}<span className="block text-sm text-muted-foreground">
              {row.department} · {row.reviewerName ?? "Eligible supervisor required"}{row.alreadyAssigned && " · Already assigned"}
              {row.onboardingStatus && " · Onboarding " + row.onboardingStatus}
            </span></span>
          </label>)}
        </div>}
      {selected.length > 250 && <Alert>Select up to 250 employees per assignment batch.</Alert>}
      <Button type="submit" disabled={mutation.isPending || selected.length === 0 || selected.length > 250}>
        Assign {selected.length || ""} {selected.length === 1 ? "employee" : "employees"}
      </Button>
    </fieldset>
  </form>
}
