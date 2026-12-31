import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { finalApi as api, type FinalAction, type FinalInput, type FinalResult, type FinalReview } from "./final-review-api"
import { PerformancePrint } from "./PerformancePrint"

const states = ["", "Awaiting approval submission", "Under approval", "Returned", "Finalized", "Released", "Acknowledged", "Completed"]
const commands: Record<FinalAction, string> = {
  release: "Release to employee", retry: "Retry or refresh approval", return: "Return from approval", complete: "Complete evaluation",
}

export function FinalReviewPanel({ company, evaluation, writable }: { company: string; evaluation: string; writable: boolean }) {
  const [editor, setEditor] = useState(false)
  const [action, setAction] = useState<{ action: FinalAction; record: FinalResult } | null>(null)
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["performance", company, "evaluations", evaluation, "final-review"],
    queryFn: ({ signal }) => api.review(company, evaluation, signal),
    refetchInterval: query => query.state.data?.versions.some(x => x.status === 1 || x.status === 2) ? 15_000 : false,
  })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading final review…</LoadingState>
  const review = query.data
  const refresh = async () => {
    setEditor(false)
    setAction(null)
    await client.invalidateQueries({ queryKey: ["performance", company] })
  }
  const latest = review.versions[0]

  return <section aria-label="Final review and approval" className="space-y-4">
    <h3 className="text-base font-medium">Final review and approval</h3>
    <p>Final review due {review.deadline}{review.requiresApproval ? " · Centralized approval required" : ""}</p>
    {review.supervisorScore && <p>Supervisor rating · {review.supervisorScore.rating.toFixed(2)} · {review.supervisorScore.classification}</p>}
    {writable && (review.canStart || review.canAmend) && !editor &&
      <Button onClick={() => setEditor(true)}>{review.canAmend ? "Create versioned amendment" : "Review final result"}</Button>}
    {editor && <FinalEditor key={review.evaluationVersion} review={review} close={() => setEditor(false)}
      save={async input => { await api.start(company, evaluation, input); await refresh() }} />}
    {review.versions.map(record => <article key={record.id} className="space-y-2 rounded-lg border p-3">
      <h4 className="font-medium">Final version {record.version} · {states[record.status]}</h4>
      <p>{record.rating.toFixed(2)} · {record.classification} · Supervisor rating {record.supervisorRating.toFixed(2)}</p>
      {record.comments && <p className="whitespace-pre-wrap">{record.comments}</p>}
      {record.adjustmentReason && <p>Score adjustment · {record.adjustmentReason}</p>}
      {record.amendmentReason && <p>Amendment · {record.amendmentReason}</p>}
      {record.approvalId && <p className="break-all text-sm text-muted-foreground">Approval request {record.approvalId}</p>}
      {record.approvalMessage && <Alert>{record.approvalMessage}</Alert>}
      {record.returnReason && <p>{record.returnPending ? "Return requested" : "Return reason"} · {record.returnReason}</p>}
      {record.disagreed !== null && <p>{record.disagreed ? "Employee acknowledged with disagreement" : "Employee acknowledged receipt"}</p>}
      {record.acknowledgmentComment && <p className="whitespace-pre-wrap">{record.acknowledgmentComment}</p>}
      {record.status >= 4 && <PerformancePrint title={"Final evaluation · Version " + record.version} label="Print final summary">
        <p>Weighted rating · {record.rating.toFixed(2)} · {record.classification}</p>
        <p>Supervisor rating · {record.supervisorRating.toFixed(2)}</p>
        {record.comments && <p>{record.comments}</p>}
      </PerformancePrint>}
      {writable && record === latest && !action && <div className="flex flex-wrap gap-2">
        {record.status === 4 && <Button onClick={() => setAction({ action: "release", record })}>Release to employee</Button>}
        {record.status === 6 && <Button onClick={() => setAction({ action: "complete", record })}>Complete evaluation</Button>}
        {(record.status === 1 || record.status === 2) && <>
          <Button variant="outline" onClick={() => setAction({ action: "retry", record })}>Retry or refresh approval</Button>
          {!record.returnPending && <Button variant="outline" onClick={() => setAction({ action: "return", record })}>Return from approval</Button>}
        </>}
      </div>}
    </article>)}
    {action && <FinalCommand company={company} evaluation={evaluation} {...action} close={() => setAction(null)} changed={refresh} />}
  </section>
}

function FinalEditor({ review, save, close }: { review: FinalReview; save: (input: FinalInput) => Promise<void>; close: () => void }) {
  const [rating, setRating] = useState("")
  const [adjustmentReason, setAdjustmentReason] = useState("")
  const [comments, setComments] = useState("")
  const [amendmentReason, setAmendmentReason] = useState("")
  const adjusted = rating !== "" && Number(rating) !== review.supervisorScore?.rating
  const mutation = useMutation({ mutationFn: () => save({ evaluationVersion: review.evaluationVersion,
    adjustment: adjusted ? Number(rating) : null, adjustmentReason: adjusted ? adjustmentReason : null,
    comments, amendmentReason: review.canAmend ? amendmentReason : null }) })
  return <form className="space-y-3 rounded-lg border p-3" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <FormField label="Final review comments">
      <Input required={review.requiresComments} maxLength={4000}
      value={comments} onChange={e => setComments(e.target.value)} />
    </FormField>
    <FormField label="Adjusted rating">
      <Input type="number" step="0.01"
      min={Math.min(...review.levels.map(x => x.value))} max={Math.max(...review.levels.map(x => x.value))}
      placeholder={String(review.supervisorScore?.rating ?? "")} value={rating} onChange={e => setRating(e.target.value)} />
    </FormField>
    {adjusted && <FormField label="Reason for score adjustment">
      <Input required maxLength={2000}
      value={adjustmentReason} onChange={e => setAdjustmentReason(e.target.value)} />
    </FormField>}
    {review.canAmend && <FormField label="Reason for amendment">
      <Input required maxLength={2000}
      value={amendmentReason} onChange={e => setAmendmentReason(e.target.value)} />
    </FormField>}
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={mutation.isPending}>
      {review.requiresApproval ? "Submit for approval" : "Finalize evaluation"}</Button>
      <Button variant="outline" disabled={mutation.isPending} onClick={close}>Back</Button></div>
  </form>
}

function FinalCommand({ company, evaluation, record, action, close, changed }: {
  company: string; evaluation: string; record: FinalResult; action: FinalAction; close: () => void; changed: () => Promise<void>
}) {
  const [reason, setReason] = useState("")
  const mutation = useMutation({ mutationFn: () => api.command(company, evaluation, record, action, reason || undefined), onSuccess: changed })
  return <form className="space-y-3 rounded-lg border p-3" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {action === "release" && <p>This will make final version {record.version} visible in My Performance.</p>}
    {action === "return" && <FormField label="Reason for return">
      <Input required maxLength={2000}
      value={reason} onChange={e => setReason(e.target.value)} />
    </FormField>}
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={mutation.isPending}>{commands[action]}</Button>
      <Button variant="outline" onClick={close}>Back</Button></div>
  </form>
}

export function ReleasedResultsPanel({ company, evaluation, writable }: { company: string; evaluation: string; writable: boolean }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["performance", company, "mine", evaluation, "results"],
    queryFn: ({ signal }) => api.results(company, evaluation, signal) })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading released results…</LoadingState>
  return <section className="space-y-3" aria-label="Released results">
    <h3 className="text-base font-medium">Released results</h3>
    {!query.data.length && <p>No results have been released for this evaluation.</p>}
    {query.data.map(record => <article className="space-y-3 rounded-lg border p-3" key={record.id}>
      <h4 className="font-medium">Version {record.version} · {record.rating.toFixed(2)} · {record.classification}</h4>
      <p>Released {new Date(record.releasedAtUtc).toLocaleDateString()}</p>
      {record.comments && <p className="whitespace-pre-wrap">{record.comments}</p>}
      {record.acknowledgedAtUtc && <p>{record.disagreed ? "Acknowledged with disagreement" : "Receipt acknowledged"}</p>}
      {record.acknowledgmentComment && <p className="whitespace-pre-wrap">{record.acknowledgmentComment}</p>}
      <PerformancePrint title={"Released evaluation · Version " + record.version} label="Print released summary">
        <p>{record.rating.toFixed(2)} · {record.classification}</p>
        <p>Released {new Date(record.releasedAtUtc).toLocaleDateString()}</p>
        {record.comments && <p>{record.comments}</p>}
      </PerformancePrint>
      {record.canAcknowledge && writable && <Acknowledgment
        save={async (disagreed, comment) => {
          await api.acknowledge(company, evaluation, record, disagreed, comment)
          await client.invalidateQueries({ queryKey: ["performance", company] })
        }} />}
    </article>)}
  </section>
}

function Acknowledgment({ save }: { save: (disagreed: boolean, comment: string) => Promise<void> }) {
  const [disagreed, setDisagreed] = useState(false)
  const [comment, setComment] = useState("")
  const mutation = useMutation({ mutationFn: () => save(disagreed, comment) })
  return <form className="space-y-3" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <p>Acknowledgment confirms receipt. You can record a disagreement for HR follow-up.</p>
    <label className="flex items-center gap-2"><Checkbox checked={disagreed} onChange={e => setDisagreed(e.target.checked)} />I disagree with the result</label>
    <FormField label="Employee comment">
      <Input maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} />
    </FormField>
    <Button type="submit" disabled={mutation.isPending}>Acknowledge receipt</Button>
  </form>
}
