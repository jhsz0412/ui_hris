import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { assessmentsApi as api, type AssessmentContent, type AssessmentRating, type AssessmentVersion, type OwnAssessment } from "./self-assessment-api"
import type { TemplateDefinition } from "./templates-api"

const labels = [
  { key: "accomplishments", label: "Accomplishments" },
  { key: "challenges", label: "Challenges" },
  { key: "strengths", label: "Strengths" },
  { key: "developmentNeeds", label: "Development needs" },
] as const
const statusLabels = ["Not started", "Draft", "Submitted", "Returned"]
const blank = (): AssessmentContent => ({
  accomplishments: null, challenges: null, strengths: null, developmentNeeds: null, ratings: [], documents: [],
})

export function SelfAssessmentPanel({ company, evaluation, writable }: { company: string; evaluation: string; writable: boolean }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["performance", company, "mine", evaluation, "assessment"],
    queryFn: ({ signal }) => api.own(company, evaluation, signal) })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading self-assessment…</LoadingState>
  const assessment = query.data
  return <section className="space-y-4" aria-label="Self-assessment">
    <div className="flex flex-wrap justify-between gap-2">
      <h3 className="text-base font-medium">Self-assessment</h3>
      <span>{statusLabels[assessment.status ?? 0]} · Due {assessment.deadline}</span>
    </div>
    {assessment.returnReason && <Alert>Returned for correction. {assessment.returnReason}</Alert>}
    {assessment.editable && writable ? <AssessmentEditor key={assessment.rowVersion ?? "new"} view={assessment}
      save={async (content, submit) => {
        await api.save(company, evaluation, content, assessment.rowVersion, submit)
        await client.invalidateQueries({ queryKey: ["performance", company] })
      }} /> : assessment.content && <AssessmentSummary content={assessment.content} template={assessment.template} />}
    {assessment.history.length > 0 && <>
      <h3 className="text-base font-medium">Submitted versions</h3>
      <AssessmentHistory history={assessment.history} template={assessment.template} />
    </>}
  </section>
}

function AssessmentEditor({ view, save }: { view: OwnAssessment; save: (content: AssessmentContent, submit: boolean) => Promise<void> }) {
  const [draft, setDraft] = useState(view.content ?? blank())
  const mutation = useMutation({ mutationFn: (submit: boolean) => save(draft, submit) })
  const updateRating = (category: number, criterion: number, changes: Partial<AssessmentRating>) => setDraft(previous => {
    const current = previous.ratings.find(x => x.category === category && x.criterion === criterion)
    const next = { category, criterion, rating: current?.rating ?? null, remarks: current?.remarks ?? null, ...changes }
    return { ...previous, ratings: [...previous.ratings.filter(x => x.category !== category || x.criterion !== criterion), next] }
  })
  return <form className="space-y-4" onSubmit={event => {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    mutation.mutate(submitter?.value === "submit")
  }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset disabled={mutation.isPending} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">{labels.map(field => <FormField key={field.key} label={field.label}>
        <Textarea maxLength={4000}
          value={draft[field.key] ?? ""} onChange={event => setDraft(current => ({ ...current, [field.key]: event.target.value }))} />
      </FormField>)}</div>
      {view.template.categories.map((category, categoryIndex) => <fieldset key={categoryIndex} className="space-y-3 rounded-lg border p-3">
        <legend>{category.name}</legend>
        {category.criteria.map((criterion, index) => {
          const rating = draft.ratings.find(x => x.category === categoryIndex && x.criterion === index)
          return <div key={index} className="space-y-2 rounded-lg border p-3">
            <h4 className="font-medium">{criterion.name}</h4>
            <p>{criterion.expectations}</p>
            {criterion.instructions && <p className="text-sm text-muted-foreground">{criterion.instructions}</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              <FormField label={<>Self-rating{view.template.requiresSelfAssessment && " (required for submission)"}</>}>
                <Select value={rating?.rating ?? ""} onChange={e => updateRating(categoryIndex, index,
                  { rating: e.target.value === "" ? null : Number(e.target.value) })}>
                  <option value="">Select a rating…</option>
                  {view.levels.map(level => <option key={level.value} value={level.value}>{level.value} · {level.label}</option>)}
                </Select>
              </FormField>
              <FormField label={<>Remarks{criterion.requiresRemarks && " (required for submission)"}</>}>
                <Input maxLength={2000} value={rating?.remarks ?? ""}
                  onChange={e => updateRating(categoryIndex, index, { remarks: e.target.value })} />
              </FormField>
            </div>
          </div>
        })}
      </fieldset>)}
      {view.evidence.length > 0 && <fieldset className="space-y-2 rounded-lg border p-3">
        <legend>Evidence from Employee Files</legend>
        <div className="max-h-48 space-y-2 overflow-y-auto">{view.evidence.map(item => {
          const checked = draft.documents.some(x => x.versionId === item.versionId)
          return <label className="flex items-center gap-2" key={item.versionId}>
            <Checkbox checked={checked} disabled={!checked && draft.documents.length >= 10} onChange={e =>
              setDraft(current => ({ ...current, documents: e.target.checked
                ? [...current.documents, { documentId: item.documentId, versionId: item.versionId }]
                : current.documents.filter(x => x.versionId !== item.versionId) }))} />{item.name}
          </label>
        })}</div>
        <Link className="text-sm underline" to="/account#employee-files">Open Employee Files</Link>
      </fieldset>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" value="draft" variant="outline" disabled={mutation.isPending}>Save draft</Button>
        <Button type="submit" value="submit" disabled={mutation.isPending}>Submit self-assessment</Button>
      </div>
    </fieldset>
  </form>
}

export function ReviewerSelfAssessmentPanel({ company, id, template, writable, manage }: {
  company: string; id: string; template: TemplateDefinition; writable: boolean; manage: boolean
}) {
  const [returning, setReturning] = useState(false)
  const [reason, setReason] = useState("")
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["performance", company, "evaluations", id, "self-assessment"],
    queryFn: ({ signal }) => api.reviewer(company, id, signal) })
  const mutation = useMutation({
    mutationFn: (version: string) => api.return(company, id, version, reason),
    onSuccess: async () => { setReturning(false); setReason(""); await client.invalidateQueries({ queryKey: ["performance", company] }) },
  })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading employee self-assessment…</LoadingState>
  const view = query.data
  const version = view.rowVersion
  return <section className="space-y-4" aria-label="Employee self-assessment">
    <h3 className="text-base font-medium">Employee self-assessment</h3>
    {view.returnReason && <Alert>Returned for correction. {view.returnReason}</Alert>}
    {view.history.length ? <AssessmentHistory history={view.history} template={template} /> : <p>No submitted self-assessment.</p>}
    {writable && (manage || view.assignedReviewer) && view.canReturn && version && (returning ?
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); mutation.mutate(version) }}>
        {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
        <FormField label="Reason for return">
          <Input required maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />
        </FormField>
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={mutation.isPending}>Confirm return</Button>
          <Button variant="outline" onClick={() => setReturning(false)}>Back</Button></div>
      </form> : <Button variant="outline" onClick={() => setReturning(true)}>Return for correction</Button>)}
  </section>
}

function AssessmentHistory({ history, template }: { history: AssessmentVersion[]; template: TemplateDefinition }) {
  return <div className="space-y-2">{history.map(version => <details key={version.number} open={version === history[0]} className="space-y-3 rounded-lg border p-3">
    <summary>Submission {version.number} · {new Date(version.submittedAtUtc).toLocaleString()}</summary>
    <AssessmentSummary content={version.content} template={template} />
    {version.goalProgress.length > 0 && <ul className="list-disc pl-5">
      {version.goalProgress.map(goal => <li key={goal.goalId}>{goal.title} · {goal.attainment === null ? "No attainment recorded" : goal.attainment + "% attainment"}
        {goal.remarks && <p className="text-sm text-muted-foreground">{goal.remarks}</p>}</li>)}
    </ul>}
  </details>)}</div>
}

function AssessmentSummary({ content, template }: { content: AssessmentContent; template: TemplateDefinition }) {
  return <div className="space-y-3">
    <dl className="grid gap-3 sm:grid-cols-2">{labels.map(field => content[field.key] && <div key={field.key}>
      <dt className="font-medium">{field.label}</dt><dd className="whitespace-pre-wrap">{content[field.key]}</dd>
    </div>)}</dl>
    <ul className="space-y-2">{content.ratings.map(rating => <li key={rating.category + "-" + rating.criterion}>
      <p>{template.categories[rating.category]?.criteria[rating.criterion]?.name} · {rating.rating ?? "Unrated"}</p>
      {rating.remarks && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{rating.remarks}</p>}
    </li>)}</ul>
    {content.documents.length > 0 && <p>{content.documents.length} authorized evidence {content.documents.length === 1 ? "reference" : "references"}</p>}
  </div>
}
