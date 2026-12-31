import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { goalsApi as api, type Goal, type GoalAction, type GoalCommand, type GoalCriterion, type GoalsView, type GoalTarget } from "./goals-api"

const states = ["", "Draft", "Agreed", "In progress", "Achieved", "Not achieved", "Cancelled"]
const measurements = ["", "Numeric", "Percentage", "Milestone", "Qualitative"]
const actionLabels: Record<GoalAction, string> = {
  agree: "Agree target", amend: "Amend target", progress: "Update achievement", resolve: "Verify outcome", cancel: "Cancel goal",
}
type Editor = { action: "propose"; goal?: Goal } | { action: GoalAction; goal: Goal }

export function GoalsPanel({ company, evaluation, self, writable, manage = false }: {
  company: string; evaluation: string; self: boolean; writable: boolean; manage?: boolean
}) {
  const [editor, setEditor] = useState<Editor | null>(null)
  const client = useQueryClient()
  const key = ["performance", company, self ? "mine" : "evaluations", evaluation, "goals"]
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api.list(company, evaluation, self, signal) })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading goals and KPIs…</LoadingState>
  const view = query.data
  const mayEdit = writable && (self || manage || view.participant === 2)
  const mayAdd = mayEdit && view.mayPropose && view.criteria.some(criterion =>
    !view.goals.some(goal => goal.status !== 6 && goal.category === criterion.category && goal.criterion === criterion.criterion))
  const changed = async () => {
    setEditor(null)
    await client.invalidateQueries({ queryKey: ["performance", company] })
  }
  const actionButtons = (goal: Goal) => {
    if (!mayEdit || goal.status === 6) return []
    if (goal.status === 1 && view.mayPropose) {
      return [<Button key="edit" variant="outline" onClick={() => setEditor({ action: "propose", goal })}>Edit draft</Button>,
        (goal.proposedBy !== view.participant || manage) && <Button key="agree" variant="outline"
          onClick={() => setEditor({ action: "agree", goal })}>Agree target</Button>]
    }
    if (goal.status !== 2 && goal.status !== 3) return []
    return [
      view.mayReport && <Button key="progress" variant="outline" onClick={() => setEditor({ action: "progress", goal })}>Update achievement</Button>,
      !self && view.mayReport && <Button key="resolve" variant="outline" onClick={() => setEditor({ action: "resolve", goal })}>Verify outcome</Button>,
      manage && <Button key="amend" variant="outline" onClick={() => setEditor({ action: "amend", goal })}>Amend target</Button>,
    ]
  }

  return <section className="space-y-4" aria-label="Goals and KPIs">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-base font-medium">Goals and KPIs</h3>
      {mayAdd && <Button onClick={() => setEditor({ action: "propose" })}>Propose goal</Button>}
    </div>
    {editor && <GoalEditor key={editor.action + (editor.goal?.id ?? "")} editor={editor} view={view} self={self}
      company={company} evaluation={evaluation} close={() => setEditor(null)} changed={changed} />}
    {!view.goals.length && <p>No goals are recorded for this evaluation.</p>}
    {view.goals.map(goal => <article key={goal.id} className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-medium">{goal.target.title}</h4><span>{states[goal.status]} · {goal.weight}% evaluation weight</span>
      </div>
      <p>{goal.target.expectedOutcome}</p>
      {goal.target.description && <p className="text-muted-foreground">{goal.target.description}</p>}
      <p className="text-sm text-muted-foreground">{measurements[goal.target.measurementType]} · Target date {goal.target.targetDate}</p>
      {goal.target.target !== null && <p>Baseline {goal.target.baseline} · Target {goal.target.target} · Actual {goal.actual ?? "Pending"} {goal.target.unit}</p>}
      {goal.attainment !== null && <div className="flex items-center gap-3">
        <progress className="w-40 accent-primary" max={100} value={goal.attainment} aria-label="Goal attainment" />
        <span>{goal.attainment}%</span>
      </div>}
      {goal.remarks && <p className="whitespace-pre-wrap">{goal.remarks}</p>}
      {goal.verificationRemarks && <p className="whitespace-pre-wrap">{goal.verificationRemarks}</p>}
      {goal.evidence && <Link className="text-sm underline"
        to={self ? "/account#employee-files" : "/organization/employees/" + view.employeeId + "?tab=documents"}>
        Evidence in Employee Files · {goal.evidence.name}
      </Link>}
      <div className="flex flex-wrap gap-2">{actionButtons(goal)}
        {manage && writable && goal.status !== 6 && <Button variant="outline" onClick={() => setEditor({ action: "cancel", goal })}>Cancel goal</Button>}
      </div>
    </article>)}
  </section>
}

function GoalEditor({ editor, view, company, evaluation, self, changed, close }: {
  editor: Editor; view: GoalsView; company: string; evaluation: string; self: boolean; changed: () => Promise<void>; close: () => void
}) {
  const goal = editor.goal
  const choices = view.criteria.filter(c => goal ? c.category === goal.category && c.criterion === goal.criterion :
    !view.goals.some(x => x.status !== 6 && x.category === c.category && x.criterion === c.criterion))
  const [criterion, setCriterion] = useState(() => choices[0] ? criterionKey(choices[0]) : "")
  const [target, setTarget] = useState<GoalTarget>(goal?.target ?? {
    title: "", description: "", measurementType: 1, unit: "", baseline: null, target: null, direction: 1, targetDate: "", expectedOutcome: "",
  })
  const [actual, setActual] = useState<number | null>(goal?.actual ?? null)
  const [remarks, setRemarks] = useState(editor.action === "resolve" ? "" : goal?.remarks ?? "")
  const [outcome, setOutcome] = useState("")
  const [reason, setReason] = useState("")
  const [version, setVersion] = useState(goal?.evidence?.versionId ?? "")
  const hasTarget = editor.action === "propose" || editor.action === "amend"
  const needsReason = editor.action === "cancel" || editor.action === "amend" || editor.action === "agree" && view.participant === 3
  const mutation = useMutation({
    mutationFn: () => {
      if (editor.action === "propose") {
        const selected = choices.find(x => criterionKey(x) === criterion)
        if (!selected) throw new Error("Select a KPI criterion.")
        return api.save(company, evaluation, self, selected, target, goal)
      }
      const selectedEvidence = view.documents.find(x => x.versionId === version)
      const command: GoalCommand = { action: editor.action, rowVersion: editor.goal.rowVersion }
      if (hasTarget) command.target = target
      if (needsReason) command.reason = reason
      if (editor.action === "progress") {
        command.actual = actual
        command.remarks = remarks
        command.documentId = selectedEvidence?.documentId
        command.documentVersionId = selectedEvidence?.versionId
      }
      if (editor.action === "resolve") {
        command.remarks = remarks
        if (target.measurementType === 4) command.qualitativeAchievement = outcome === "achieved"
      }
      return api.command(company, evaluation, self, editor.goal, command)
    },
    onSuccess: changed,
  })

  return <form className="space-y-3 rounded-lg border bg-card p-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {editor.action === "propose" && <FormField label="KPI criterion">
      <Select value={criterion} disabled={!!goal} required onChange={e => setCriterion(e.target.value)}>
        {choices.map(item => <option key={criterionKey(item)} value={criterionKey(item)}>{item.categoryName} · {item.name} · {item.weight}%</option>)}
      </Select>
    </FormField>}
    {hasTarget && <GoalTargetFields target={target} change={setTarget} />}
    {editor.action === "progress" && target.measurementType !== 4 && <MeasurementField label="Actual achievement" value={actual}
      kind={target.measurementType} change={setActual} />}
    {(editor.action === "progress" || editor.action === "resolve") && <FormField label={editor.action === "resolve" ? "Verification remarks" : "Supporting remarks"}>
      <Input maxLength={2000}
        required={editor.action === "resolve"} value={remarks} onChange={e => setRemarks(e.target.value)} />
    </FormField>}
    {editor.action === "progress" && view.documents.length > 0 && <FormField label="Evidence from Employee Files">
      <Select value={version} onChange={e => setVersion(e.target.value)}><option value="">No evidence selected</option>
        {view.documents.map(doc => <option key={doc.versionId} value={doc.versionId}>{doc.name}</option>)}
      </Select>
    </FormField>}
    {editor.action === "resolve" && target.measurementType === 4 && <FormField label="Outcome">
      <Select value={outcome} required onChange={e => setOutcome(e.target.value)}><option value="">Select outcome…</option>
        <option value="achieved">Achieved</option><option value="not-achieved">Not achieved</option>
      </Select>
    </FormField>}
    {needsReason && <FormField label="Reason">
      <Input required maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />
    </FormField>}
    <div className="flex flex-wrap gap-2">
      <Button disabled={mutation.isPending} type="submit">{editor.action === "propose" ? "Save goal draft" : actionLabels[editor.action]}</Button>
      <Button disabled={mutation.isPending} variant="outline" onClick={close}>Back</Button>
    </div>
  </form>
}

function criterionKey(item: GoalCriterion) {
  return item.category + "-" + item.criterion
}

function GoalTargetFields({ target, change }: { target: GoalTarget; change: (value: GoalTarget) => void }) {
  const update = (value: Partial<GoalTarget>) => change({ ...target, ...value })
  return <div className="grid gap-3 sm:grid-cols-2">
    <FormField label="Goal title">
      <Input required maxLength={150} value={target.title} onChange={e => update({ title: e.target.value })} />
    </FormField>
    <FormField label="Target date">
      <Input type="date" required value={target.targetDate} onChange={e => update({ targetDate: e.target.value })} />
    </FormField>
    <FormField className="sm:col-span-2" label="Description">
      <Input maxLength={2000} value={target.description ?? ""} onChange={e => update({ description: e.target.value })} />
    </FormField>
    <FormField label="Measurement type">
      <Select value={target.measurementType} onChange={e => {
      const measurementType = Number(e.target.value)
      update({ measurementType, unit: null, baseline: null, target: null, direction: measurementType === 4 ? null : 1 })
    }}>
      {measurements.slice(1).map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
    </Select>
    </FormField>
    {target.measurementType === 1 && <FormField label="Unit">
      <Input required maxLength={60} value={target.unit ?? ""} onChange={e => update({ unit: e.target.value })} />
    </FormField>}
    {target.measurementType !== 4 && <>
      <FormField label="Improvement direction">
        <Select value={target.direction ?? 1} onChange={e => update({ direction: Number(e.target.value) })}>
        <option value={1}>Higher is better</option><option value={2}>Lower is better</option>
      </Select>
      </FormField>
      <MeasurementField required label="Baseline value" kind={target.measurementType} value={target.baseline} change={baseline => update({ baseline })} />
      <MeasurementField required label="Target value" kind={target.measurementType} value={target.target} change={value => update({ target: value })} />
    </>}
    <FormField className="sm:col-span-2" label="Expected outcome">
      <Input required maxLength={2000} value={target.expectedOutcome}
      onChange={e => update({ expectedOutcome: e.target.value })} />
    </FormField>
  </div>
}

function MeasurementField({ label, kind, value, change, required }: {
  label: string; kind: number; value: number | null; change: (value: number | null) => void; required?: boolean
}) {
  return <FormField label={label}>
    {kind === 3 ? <Select required={required} value={value ?? ""} onChange={e => change(e.target.value === "" ? null : Number(e.target.value))}>
      <option value="">Select a value…</option><option value={0}>Incomplete</option><option value={1}>Complete</option>
    </Select> : <Input required={required} type="number" step="0.0001" min={kind === 2 ? 0 : undefined} max={kind === 2 ? 100 : undefined}
      value={value ?? ""} onChange={e => change(e.target.value === "" ? null : Number(e.target.value))} />}
  </FormField>
}
