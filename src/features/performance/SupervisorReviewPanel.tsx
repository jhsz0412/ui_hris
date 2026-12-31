import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import type { TemplateDefinition } from "./templates-api"
import { supervisorApi as api, type Score, type SupervisorContent, type SupervisorCriterion, type SupervisorReview } from "./supervisor-review-api"

const states = ["Not started", "Draft", "Submitted", "Returned", "Resubmitted"]
const noDraft = (): SupervisorContent => ({ criteria: [], feedback: null, recommendations: null })

export function SupervisorReviewPanel({ company, id, writable, manage }: {
  company: string; id: string; writable: boolean; manage: boolean
}) {
  const [returning, setReturning] = useState(false)
  const [reason, setReason] = useState("")
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: ["performance", company] })
  const query = useQuery({ queryKey: ["performance", company, "evaluations", id, "supervisor-review"],
    queryFn: ({ signal }) => api.read(company, id, signal) })
  const returned = useMutation({
    mutationFn: (version: string) => api.return(company, id, version, reason),
    onSuccess: async () => { setReturning(false); setReason(""); await refresh() },
  })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading supervisor review…</LoadingState>
  const view = query.data
  const version = view.rowVersion
  return <section className="space-y-4" aria-label="Supervisor review">
    <div className="flex flex-wrap justify-between gap-2"><h3 className="text-base font-medium">Supervisor review</h3>
      <span>{states[view.status ?? 0]} · Due {view.deadline}</span></div>
    {view.returnReason && <Alert>Returned for correction. {view.returnReason}</Alert>}
    {view.selfScore && <p>Employee self-rating · {view.selfScore.rating.toFixed(2)} · {view.selfScore.classification}</p>}
    {writable && view.editable && <SupervisorEditor key={version ?? "new"} view={view}
      score={content => api.preview(company, id, content)} save={async (content, submit) => {
        await api.save(company, id, content, version, submit)
        await refresh()
      }} />}
    {view.history.map(version => <details key={version.number} open={version === view.history[0]} className="space-y-3 rounded-lg border p-3">
      <summary>Supervisor submission {version.number} · {new Date(version.submittedAtUtc).toLocaleString()}</summary>
      <ScoreSummary score={version.score} template={view.template} />
      <p className="whitespace-pre-wrap">{version.content.feedback}</p>
      {version.content.recommendations && <p className="whitespace-pre-wrap">Recommendations · {version.content.recommendations}</p>}
      <ul className="space-y-2">{version.content.criteria.map(item => <li key={item.category + "-" + item.criterion}>
        <p>{view.template.categories[item.category]?.criteria[item.criterion]?.name} · {item.notApplicable ? "Not applicable" : item.rating}</p>
        {item.exclusionReason && <p className="text-muted-foreground">{item.exclusionReason}</p>}
        {item.remarks && <p className="text-muted-foreground">{item.remarks}</p>}
      </li>)}</ul>
    </details>)}
    {writable && manage && !view.assignedReviewer && view.canReturn && version && (returning ?
      <form className="space-y-3" onSubmit={event => { event.preventDefault(); returned.mutate(version) }}>
        {returned.error && <Alert variant="destructive">{returned.error.message}</Alert>}
        <FormField label="Correction reason">
          <Input required maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />
        </FormField>
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={returned.isPending}>Confirm return</Button>
          <Button variant="outline" onClick={() => setReturning(false)}>Back</Button></div>
      </form> : <Button variant="outline" onClick={() => setReturning(true)}>Return supervisor review</Button>)}
  </section>
}

function SupervisorEditor({ view, score, save }: {
  view: SupervisorReview; score: (content: SupervisorContent) => Promise<Score>; save: (content: SupervisorContent, submit: boolean) => Promise<void>
}) {
  const [draft, setDraft] = useState(view.draft ?? noDraft())
  const preview = useMutation({ mutationFn: () => score(draft) })
  const mutation = useMutation({ mutationFn: (submit: boolean) => save(draft, submit) })
  const update = (category: number, criterion: number, changes: Partial<SupervisorCriterion>) => {
    preview.reset()
    setDraft(previous => {
      const existing = previous.criteria.find(x => x.category === category && x.criterion === criterion)
      const next = { category, criterion, rating: null, remarks: null, notApplicable: false, exclusionReason: null, ...existing, ...changes }
      return { ...previous, criteria: [...previous.criteria.filter(x => x.category !== category || x.criterion !== criterion), next] }
    })
  }
  const busy = preview.isPending || mutation.isPending
  return <form className="space-y-4" onSubmit={event => {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    mutation.mutate(submitter?.value === "submit")
  }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {preview.error && <Alert variant="destructive">{preview.error.message}</Alert>}
    <fieldset className="space-y-4" disabled={busy}>
      {view.template.categories.map((category, c) => <fieldset key={c} className="space-y-3 rounded-lg border p-3">
        <legend>{category.name} · {category.weight}%</legend>
        {category.criteria.map((criterion, i) => {
          const rating = draft.criteria.find(x => x.category === c && x.criterion === i)
          const self = view.selfRatings.find(x => x.category === c && x.criterion === i)
          return <div key={i} className="space-y-2 rounded-lg border p-3">
            <h4 className="font-medium">{criterion.name} · {criterion.weight}% of category</h4>
            <p>{criterion.expectations}</p>
            <p className="text-sm text-muted-foreground">Employee rating · {self?.rating ?? "Unavailable"}{self?.remarks && " · " + self.remarks}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <FormField label="Supervisor rating">
                <Select value={rating?.rating ?? ""} disabled={rating?.notApplicable}
                onChange={e => update(c, i, { rating: e.target.value === "" ? null : Number(e.target.value) })}>
                <option value="">Select a rating…</option>
                {view.levels.map(level => <option key={level.value} value={level.value}>{level.value} · {level.label}</option>)}
              </Select>
              </FormField>
              <FormField label="Remarks">
                <Input maxLength={2000} value={rating?.remarks ?? ""}
                onChange={e => update(c, i, { remarks: e.target.value })} />
              </FormField>
            </div>
            <label className="flex items-center gap-2"><Checkbox checked={rating?.notApplicable ?? false}
              onChange={e => update(c, i, { notApplicable: e.target.checked, rating: null, exclusionReason: null })} />Not applicable</label>
            {rating?.notApplicable && <FormField label="Reason for exclusion">
              <Input maxLength={2000} value={rating.exclusionReason ?? ""}
              onChange={e => update(c, i, { exclusionReason: e.target.value })} />
            </FormField>}
          </div>
        })}
      </fieldset>)}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Supervisor feedback">
          <Input maxLength={4000} value={draft.feedback ?? ""}
          onChange={e => setDraft(current => ({ ...current, feedback: e.target.value }))} />
        </FormField>
        <FormField label="Recommendations">
          <Input maxLength={4000} value={draft.recommendations ?? ""}
          onChange={e => setDraft(current => ({ ...current, recommendations: e.target.value }))} />
        </FormField>
        <FormField label="Personnel recommendation">
          <Select value={draft.personnelRecommendation ?? ""}
          onChange={e => setDraft(current => ({ ...current, personnelRecommendation: e.target.value ? Number(e.target.value) : null }))}>
          <option value="">None</option><option value={1}>Promotion</option><option value={2}>Regularization</option>
        </Select>
        </FormField>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={busy} onClick={() => preview.mutate()}>Preview weighted score</Button>
        <Button variant="outline" disabled={busy} type="submit" value="draft">Save draft</Button>
        <Button disabled={busy} type="submit" value="submit">Submit supervisor review</Button>
      </div>
      {preview.data && <ScoreSummary score={preview.data} template={view.template} />}
    </fieldset>
  </form>
}

export function ScoreSummary({ score, template }: { score: Score; template: TemplateDefinition }) {
  return <div className="space-y-2 rounded-lg border p-3">
    <p className="font-medium">Weighted rating · {score.rating.toFixed(2)} · {score.classification}</p>
    <ul className="space-y-1">{score.categories.map(item => <li key={item.category}>
      {template.categories[item.category]?.name} · {item.rating.toFixed(2)} rating · {item.contribution.toFixed(2)} contribution
    </li>)}</ul>
  </div>
}
