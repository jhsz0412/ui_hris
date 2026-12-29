import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Select } from "@/components/ui/select"
import { useAccount, usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { DeadlineSummary, PerformanceHistory } from "./PeriodFields"
import { GoalsPanel } from "./GoalsPanel"
import { ReviewerSelfAssessmentPanel } from "./SelfAssessmentPanel"
import { SupervisorReviewPanel } from "./SupervisorReviewPanel"
import { FinalReviewPanel } from "./FinalReviewPanel"
import { EvaluationSourcePanel } from "./EvaluationSourcePanel"
import { supervisorApi } from "./supervisor-review-api"
import { TemplateSummary } from "./TemplatesPage"
import { periodsApi as api, type EvaluationRow } from "./periods-api"

const evaluationStates = ["", "Assigned", "Cancelled", "Supervisor review", "Final review", "Under approval",
  "Finalized", "Released", "Acknowledged", "Completed"]

export default function EvaluationsPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const manage = usePermission("performance.evaluations.manage")
  return <div className="space-y-5">
    <PageHeader title="Employee Evaluations" />
    {company ? <Evaluations key={company + ":" + generation} company={company} manage={manage && company === writable} />
      : <Alert>Select one company to view its employee evaluations.</Alert>}
  </div>
}

function Evaluations({ company, manage }: { company: string; manage: boolean }) {
  const [params, setParams] = useSearchParams()
  const [term, setTerm] = useState("")
  const [status, setStatus] = useState(params.get("status") ?? "")
  const [assigned, setAssigned] = useState(false)
  const hasEmployment = !!useAccount().data?.employeeId
  const period = params.get("period")
  const department = params.get("department")
  const employee = params.get("employee")
  const selected = params.get("evaluation")
  const key = ["performance", company, "evaluations"]
  const query = useQuery({
    queryKey: [...key, "list", period, employee, assigned],
    queryFn: ({ signal }) => {
      if (assigned) return supervisorApi.queue(company, period, signal)
      const filters = new URLSearchParams()
      if (period) filters.set("period", period)
      if (employee) filters.set("employee", employee)
      return api.evaluations(company, signal, filters)
    },
  })
  const rows = query.data?.filter(row => (!status || (status === "pending" ? row.status !== 2 && row.status !== 9 : row.status === Number(status))) &&
    (!department || row.employment.departmentId === department) &&
    [row.employment.employeeName, row.employment.employeeNumber, row.periodName, row.reviewerName]
      .some(value => value.toLowerCase().includes(term.trim().toLowerCase()))) ?? []
  const setFilter = (name: string, value?: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next)
  }

  return <>
    <DirectorySurface title="Evaluations" toolbar={<div className="flex flex-wrap gap-2">
      <Input aria-label="Search evaluations" placeholder="Search employee or period" value={term} onChange={e => setTerm(e.target.value)} />
      <Select aria-label="Filter by evaluation status" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">All statuses</option>
        <option value="pending">Pending evaluations</option>
        {evaluationStates.slice(1).map((state, index) => <option key={state} value={index + 1}>{state}</option>)}
      </Select>
      {period && <Button variant="outline" onClick={() => setFilter("period")}>Clear period filter</Button>}
      {employee && <Button variant="outline" onClick={() => setFilter("employee")}>Clear employee filter</Button>}
      {department && <Button variant="outline" onClick={() => setFilter("department")}>Clear department filter</Button>}
      {hasEmployment && <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={assigned} onChange={e => setAssigned(e.target.checked)} />My review queue
      </label>}
    </div>}>
      {query.error ? <Alert variant="destructive">{query.error.message}</Alert>
        : query.isPending ? <p role="status" className="p-4">Loading employee evaluations…</p>
        : !rows.length ? <p className="p-4">No employee evaluations match this view.</p>
        : <DirectoryRows label="Employee evaluations" rows={rows} columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => <>{row.employment.employeeName}
            <p className="text-sm text-muted-foreground">{row.employment.employeeNumber} · {row.employment.departmentName}</p></> },
          { key: "period", label: "Period", cell: row => row.periodName },
          { key: "reviewer", label: "Reviewer", cell: row => row.reviewerName },
          { key: "status", label: "Status", cell: row => evaluationStates[row.status] },
          { key: "action", label: "Actions", actions: true, cell: row =>
            <Button variant="outline" onClick={() => setFilter("evaluation", row.id)}>Open evaluation</Button> },
        ]} />}
    </DirectorySurface>
    {selected && <Dialog title="Employee evaluation" size="xl" onClose={() => setFilter("evaluation")}>
      <EvaluationWorkspace key={selected} company={company} id={selected} manage={manage} />
    </Dialog>}
  </>
}

function EvaluationWorkspace({ company, id, manage }: { company: string; id: string; manage: boolean }) {
  const [action, choose] = useState<"cancel" | "reassign" | null>(null)
  const [tab, setTab] = useState<"details" | "goals" | "assessment" | "supervisor" | "final">("details")
  const writable = useWriteCompanyId() === company
  const final = usePermission("performance.final.manage")
  const client = useQueryClient()
  const key = ["performance", company, "evaluations", id]
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api.detail(company, id, signal) })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <p role="status">Loading evaluation…</p>
  const { evaluation, template, deadlines, history } = query.data
  return <div className="space-y-5">
    <div>
      <h3 className="font-medium">{evaluation.employment.employeeName} · {evaluation.periodName}</h3>
      <p className="text-muted-foreground">{evaluation.employment.employeeNumber} · {evaluation.employment.departmentName} · {evaluation.employment.positionName}</p>
      <p>{evaluationStates[evaluation.status]} · Reviewer {evaluation.reviewerName}</p>
    </div>
    <div className="flex flex-wrap gap-2" aria-label="Evaluation sections">
      <Button variant={tab === "details" ? "default" : "outline"} aria-pressed={tab === "details"} onClick={() => setTab("details")}>Details</Button>
      <Button variant={tab === "goals" ? "default" : "outline"} aria-pressed={tab === "goals"} onClick={() => setTab("goals")}>Goals and KPIs</Button>
      <Button variant={tab === "assessment" ? "default" : "outline"} aria-pressed={tab === "assessment"}
        onClick={() => setTab("assessment")}>Self-assessment</Button>
      <Button variant={tab === "supervisor" ? "default" : "outline"} aria-pressed={tab === "supervisor"}
        onClick={() => setTab("supervisor")}>Supervisor review</Button>
      {final && <Button variant={tab === "final" ? "default" : "outline"} aria-pressed={tab === "final"}
        onClick={() => setTab("final")}>Final review</Button>}
    </div>
    {tab === "goals" ? <GoalsPanel company={company} evaluation={id} self={false} writable={writable} manage={manage} />
      : tab === "assessment" ? <ReviewerSelfAssessmentPanel company={company} id={id} template={template.definition} writable={writable} manage={manage} />
      : tab === "supervisor" ? <SupervisorReviewPanel company={company} id={id} writable={writable} manage={manage} />
      : tab === "final" && final ? <FinalReviewPanel company={company} evaluation={id} writable={writable} /> : <>
    <DeadlineSummary deadlines={deadlines} />
    <EvaluationSourcePanel company={company} evaluation={id} employee={evaluation.employment.employeeId} writable={writable} manage={manage} />
    {manage && (evaluation.status === 1 || evaluation.status === 3 || evaluation.status === 4) && <div className="flex flex-wrap gap-2">
      {evaluation.status !== 4 && <Button variant="outline" onClick={() => choose("reassign")}>Reassign reviewer</Button>}
      <Button variant="outline" onClick={() => choose("cancel")}>Cancel assignment</Button>
    </div>}
    {action && <EvaluationCommand key={action} company={company} evaluation={evaluation} action={action} close={() => choose(null)}
      changed={async () => { choose(null); await client.invalidateQueries({ queryKey: ["performance", company] }) }} />}
    <details className="space-y-3 rounded-lg border p-3">
      <summary className="font-medium">Evaluation criteria · Revision {template.number}</summary>
      <p className="text-muted-foreground">{template.definition.name} · {template.evaluationTypeName} · {template.ratingScaleName}</p>
      <TemplateSummary definition={template.definition} />
    </details>
    <h3 className="font-medium">Assignment history</h3>
    <PerformanceHistory events={history} />
    </>}
  </div>
}

function EvaluationCommand({ company, evaluation, action, close, changed }: {
  company: string; evaluation: EvaluationRow; action: "cancel" | "reassign"; close: () => void; changed: () => Promise<void>
}) {
  const [reason, setReason] = useState("")
  const [reviewer, setReviewer] = useState("")
  const reviewers = useQuery({ queryKey: ["performance", company, "evaluations", evaluation.id, "reviewers"],
    enabled: action === "reassign", queryFn: ({ signal }) => api.reviewers(company, evaluation.id, signal) })
  const mutation = useMutation({
    mutationFn: () => api.evaluationAction(company, evaluation, action, reason, reviewer || undefined), onSuccess: changed,
  })
  return <form className="space-y-3 rounded-lg border p-3" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {reviewers.error && <Alert variant="destructive">{reviewers.error.message}</Alert>}
    {action === "reassign" && <SearchableSelect aria-label="New reviewer"
      options={reviewers.data?.map(x => ({ value: x.id, label: x.name })) ?? []}
      value={reviewer} onValueChange={setReviewer} disabled={reviewers.isPending || mutation.isPending} />}
    <label className="grid gap-1">Reason<Input required maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} /></label>
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={mutation.isPending || action === "reassign" && !reviewer}>
        {action === "reassign" ? "Confirm reassignment" : "Confirm cancellation"}
      </Button>
      <Button variant="outline" onClick={close} disabled={mutation.isPending}>Back</Button>
    </div>
  </form>
}
