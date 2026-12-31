import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { ImprovementPlanEditor } from "./ImprovementPlanEditor"
import { PerformancePrint } from "./PerformancePrint"
import { plansApi as api, type ObjectiveUpdate, type PlanAction, type PlanDetail } from "./plans-api"

const states = ["", "Draft", "Active", "Under review", "Completed", "Extended", "Cancelled"]
const outcomes = ["", "Objectives met", "Objectives partially met", "Objectives not met"]
const commands: Record<PlanAction, string> = {
  activate: "Activate plan", progress: "Record progress", review: "Record review", extend: "Extend plan",
  complete: "Complete plan", cancel: "Cancel plan",
}

export default function ImprovementPlansPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const manage = usePermission("performance.plans.manage")
  return <div className="space-y-4">
    <PageHeader title="Improvement Plans" />
    {company ? <ImprovementPlans key={company + ":" + generation} company={company} self={false}
      writable={company === writable} manage={manage && company === writable} />
      : <Alert>Select one company to view its improvement plans.</Alert>}
  </div>
}

export function ImprovementPlans({ company, self, writable, manage = false }: {
  company: string; self: boolean; writable: boolean; manage?: boolean
}) {
  const [params] = useSearchParams()
  const employee = params.get("employee") ?? undefined
  const [filter, setFilter] = useState(params.get("status") ?? "")
  const [selected, setSelected] = useState<string | null>(params.get("plan"))
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["performance", company, "plans", self, employee],
    queryFn: ({ signal }) => api.list(company, self, signal, employee) })
  const rows = query.data?.filter(x => !filter || (filter === "overdue" ? x.overdue
    : filter === "active" ? x.status === 2 || x.status === 3 || x.status === 5 : x.status === Number(filter))) ?? []

  return <>
    <DirectorySurface title={self ? "My improvement plans" : "Plans"} toolbar={<div className="flex flex-wrap gap-2">
      <Select aria-label="Filter plan status" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">All statuses</option><option value="active">Active plans</option><option value="overdue">Overdue</option>
        {states.slice(1).map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
      </Select>
      {manage && <Button onClick={() => setSelected("new")}>New improvement plan</Button>}
    </div>}>
      {query.error ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} /> : query.isPending ?
        <LoadingState rows={3}>Loading improvement plans…</LoadingState> : rows.length ?
        <DirectoryRows label="Improvement plans" rows={rows} columns={[
          { key: "plan", label: "Plan", primary: true, cell: row => <>{row.title}
            {!self && <div className="text-sm text-muted-foreground">{row.employeeNumber} · {row.employeeName}</div>}</> },
          { key: "supervisor", label: "Supervisor", cell: row => row.supervisorName },
          { key: "target", label: "Target date", cell: row => row.target },
          { key: "status", label: "Status", cell: row => states[row.status] + (row.overdue ? " · Overdue" : "") },
          { key: "action", label: "Actions", actions: true, cell: row =>
            <Button variant="outline" onClick={() => setSelected(row.id)}>Open plan</Button> },
        ]} /> : <div className="p-4"><EmptyState title="No improvement plans match this view." /></div>}
    </DirectorySurface>
    {selected && <Dialog title={selected === "new" ? "New improvement plan" : "Improvement plan"} size="xl" onClose={() => setSelected(null)}>
      {selected === "new" ? <ImprovementPlanEditor company={company} save={async input => {
        const id = await api.save(company, input)
        await client.invalidateQueries({ queryKey: ["performance", company] })
        setSelected(id)
      }} /> : <PlanWorkspace key={selected} id={selected} company={company} self={self} writable={writable} manage={manage} />}
    </Dialog>}
  </>
}

function PlanWorkspace({ company, id, self, writable, manage }: {
  company: string; id: string; self: boolean; writable: boolean; manage: boolean
}) {
  const [action, setAction] = useState<PlanAction | "edit" | null>(null)
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["performance", company, "plans", self, id], queryFn: ({ signal }) => api.detail(company, id, self, signal) })
  const refresh = async () => {
    setAction(null)
    await client.invalidateQueries({ queryKey: ["performance", company] })
  }
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading plan…</LoadingState>
  const view = query.data
  const { plan, definition } = view
  if (action === "edit") return <ImprovementPlanEditor company={company} current={view} save={async input => {
    await api.save(company, input, id)
    await refresh()
  }} />
  const actions: PlanAction[] = plan.status === 1 ? ["activate", "cancel"]
    : plan.status === 2 || plan.status === 3 || plan.status === 5
      ? ["progress", "review", "extend", ...(plan.status === 3 ? ["complete" as const] : []), "cancel"] : []

  return <section className="space-y-4" aria-label="Improvement plan details">
    <h3 className="text-base font-medium">{plan.title}</h3>
    <p>{plan.employeeName} · {states[plan.status]}{plan.overdue && " · Overdue"}</p>
    <p>Supervisor {plan.supervisorName} · {definition.start} to {definition.target}</p>
    <p>Review dates · {definition.reviewDates.join(", ")}</p>
    {definition.developmentRecommendation && <p>Development recommendation · {definition.developmentRecommendation}</p>}
    {view.outcome && <p>Final outcome · {outcomes[view.outcome]}</p>}
    {view.acknowledgedAtUtc && <p>Employee acknowledged the current plan.</p>}
    <PerformancePrint title={plan.title} label="Print improvement plan">
      <p>{plan.employeeName} · {plan.employeeNumber}</p>
      <p>Supervisor {plan.supervisorName} · {definition.start} to {definition.target} · {states[plan.status]}</p>
      <p>Review dates · {definition.reviewDates.join(", ")}</p>
      <ol className="list-decimal space-y-2 pl-5">{definition.objectives.map((objective, index) => <li key={index}>
        <strong>{objective.area}</strong><p>{objective.concern}</p><p>Measure · {objective.measure}</p>
        <p>Expected outcome · {objective.expectedOutcome}</p><p>Support · {objective.support}</p>
      </li>)}</ol>
      {view.outcome && <p>Final outcome · {outcomes[view.outcome]}</p>}
    </PerformancePrint>
    {manage && <div className="flex flex-wrap gap-2">
      {plan.status === 1 && <Button variant="outline" onClick={() => setAction("edit")}>Edit draft</Button>}
      {actions.map(item => <Button variant="outline" key={item} onClick={() => setAction(item)}>{commands[item]}</Button>)}
    </div>}
    {action && <PlanActionForm key={action} action={action} company={company} plan={view} changed={refresh} close={() => setAction(null)} />}
    {self && writable && view.canAcknowledge && <PlanAcknowledgment company={company} plan={view} changed={refresh} />}
    <h4 className="font-medium">Improvement objectives</h4>
    {definition.objectives.map((objective, index) => <article key={index} className="space-y-2 rounded-lg border p-3">
      <h5 className="font-medium">{objective.area}</h5>
      <p>{objective.concern}</p><p>Measure · {objective.measure}</p>
      <p>Expected outcome · {objective.expectedOutcome}</p><p>Support · {objective.support}</p>
    </article>)}
    <h4 className="font-medium">Progress and history</h4>
    <ol className="space-y-2">{view.history.map((event, index) => <li key={index} className="rounded-lg border p-3">
      <p className="font-medium">{event.action} · {new Date(event.occurredAtUtc).toLocaleDateString()}</p>
      {event.remarks && <p className="whitespace-pre-wrap">{event.remarks}</p>}
      {event.previousTarget && <p>Target extended from {event.previousTarget} to {event.target}</p>}
      {event.objectives.map(item => <p key={item.objective}>{definition.objectives[item.objective]?.area} · {item.progress}{item.met && " · Met"}</p>)}
    </li>)}</ol>
  </section>
}

function PlanActionForm({ action, company, plan, changed, close }: {
  action: PlanAction; company: string; plan: PlanDetail; changed: () => Promise<void>; close: () => void
}) {
  const [remarks, setRemarks] = useState("")
  const [target, setTarget] = useState("")
  const [reviewDate, setReviewDate] = useState("")
  const [outcome, setOutcome] = useState("")
  const [objectives, setObjectives] = useState<ObjectiveUpdate[]>([])
  const mutation = useMutation({ mutationFn: () => api.command(company, plan.plan.id, {
    action, rowVersion: plan.rowVersion, remarks, target: target || undefined, reviewDates: reviewDate ? [reviewDate] : undefined,
    outcome: outcome ? Number(outcome) : undefined, objectives: objectives.filter(item => item.progress.trim()),
  }), onSuccess: changed })
  const updateObjective = (objective: number, update: Partial<ObjectiveUpdate>) => setObjectives(current => [
    ...current.filter(x => x.objective !== objective),
    { progress: "", met: false, ...current.find(x => x.objective === objective), ...update, objective },
  ])

  return <form className="space-y-3 rounded-lg border p-3" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {action !== "activate" && <FormField label="Remarks or reason">
      <Input required maxLength={2000}
      value={remarks} onChange={e => setRemarks(e.target.value)} />
    </FormField>}
    {action === "extend" && <div className="grid gap-2 sm:grid-cols-2">
      <FormField label="Extended target date">
        <Input required type="date" value={target} onChange={e => setTarget(e.target.value)} />
      </FormField>
      <FormField label="New review date">
        <Input required type="date" max={target} value={reviewDate} onChange={e => setReviewDate(e.target.value)} />
      </FormField>
    </div>}
    {action === "complete" && <FormField label="Final outcome">
      <Select required value={outcome} onChange={e => setOutcome(e.target.value)}>
      <option value="">Select an outcome…</option>{outcomes.slice(1).map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
    </Select>
    </FormField>}
    {(action === "review" || action === "progress") && plan.definition.objectives.map((objective, index) => {
      const current = objectives.find(x => x.objective === index)
      return <div className="rounded-lg border p-2" key={index}>
        <FormField label={<>{objective.area} progress</>}>
          <Input maxLength={2000} value={current?.progress ?? ""}
          onChange={e => updateObjective(index, { progress: e.target.value })} />
        </FormField>
        <label className="mt-2 flex items-center gap-2"><Checkbox checked={current?.met ?? false}
          onChange={e => updateObjective(index, { met: e.target.checked })} />Objective met</label>
      </div>
    })}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={mutation.isPending}>{commands[action]}</Button>
      <Button variant="outline" onClick={close}>Back</Button>
    </div>
  </form>
}

function PlanAcknowledgment({ company, plan, changed }: { company: string; plan: PlanDetail; changed: () => Promise<void> }) {
  const [comment, setComment] = useState("")
  const mutation = useMutation({ mutationFn: () => api.acknowledge(company, plan, comment), onSuccess: changed })
  return <form className="space-y-3" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <FormField label="Acknowledgment comment">
      <Input maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} />
    </FormField>
    <Button type="submit" disabled={mutation.isPending}>Acknowledge plan</Button>
  </form>
}
