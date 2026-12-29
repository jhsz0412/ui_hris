import { useState, type FormEvent } from "react"
import { useMutation } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { casesApi, type ExitInterviewInput, type OffboardingCase } from "./case-api"
import { myOffboardingApi } from "./my-offboarding-api"

type InterviewAction = "draft" | "submit" | "record" | "review" | "close"

const statusLabel = (status: string) =>
  status === "NotStarted" ? "Not started" : status.replace(/([a-z])([A-Z])/g, "$1 $2")
const text = (value: string) => value.trim() || null
const rating = (value: string) => value ? Number(value) : null

export default function ExitInterviewPanel({ record, company, canEdit, self = false, changed }: {
  record: OffboardingCase
  company: string
  canEdit: boolean
  self?: boolean
  changed: (updated: OffboardingCase) => Promise<void>
}) {
  const interview = record.exitInterview
  const confidential = usePermission("offboarding.confidential") && !self
  const [status, setStatus] = useState(interview?.status ?? "NotStarted")
  const [rowVersion, setRowVersion] = useState<string | null>(interview?.rowVersion ?? null)
  const [interviewDate, setInterviewDate] = useState(interview?.interviewDate ?? "")
  const [interviewer, setInterviewer] = useState(interview?.interviewer ?? "")
  const [reason, setReason] = useState(interview?.reason ?? "")
  const [whatWentWell, setWhatWentWell] = useState(interview?.whatWentWell ?? "")
  const [whatCouldImprove, setWhatCouldImprove] = useState(interview?.whatCouldImprove ?? "")
  const [suggestions, setSuggestions] = useState(interview?.suggestions ?? "")
  const [overallRating, setOverallRating] = useState(interview?.overallRating?.toString() ?? "")
  const [managementRating, setManagementRating] = useState(interview?.managementRating?.toString() ?? "")
  const [workEnvironmentRating, setWorkEnvironmentRating] = useState(interview?.workEnvironmentRating?.toString() ?? "")
  const [comments, setComments] = useState(interview?.comments ?? "")
  const [hrNotes, setHrNotes] = useState(confidential ? interview?.hrNotes ?? "" : "")

  const mutation = useMutation({
    mutationFn: async (action: InterviewAction) => {
      const body: ExitInterviewInput = {
        action,
        interviewDate: interviewDate || null,
        interviewer: text(interviewer),
        reason: text(reason),
        whatWentWell: text(whatWentWell),
        whatCouldImprove: text(whatCouldImprove),
        suggestions: text(suggestions),
        overallRating: rating(overallRating),
        managementRating: rating(managementRating),
        workEnvironmentRating: rating(workEnvironmentRating),
        comments: text(comments),
        hrNotes: confidential ? text(hrNotes) : null,
        rowVersion,
      }
      return self
        ? await myOffboardingApi.saveExitInterview(company, record.id, body)
        : await casesApi.exitInterview(company, record.id, body)
    },
    onSuccess: async updated => {
      const saved = updated.exitInterview
      if (saved) {
        setStatus(saved.status)
        setRowVersion(saved.rowVersion)
        setInterviewer(saved.interviewer ?? "")
        setReason(saved.reason ?? "")
        setWhatWentWell(saved.whatWentWell ?? "")
        setWhatCouldImprove(saved.whatCouldImprove ?? "")
        setSuggestions(saved.suggestions ?? "")
        setOverallRating(saved.overallRating?.toString() ?? "")
        setManagementRating(saved.managementRating?.toString() ?? "")
        setWorkEnvironmentRating(saved.workEnvironmentRating?.toString() ?? "")
        setComments(saved.comments ?? "")
        if (confidential) setHrNotes(saved.hrNotes ?? "")
      }
      await changed(updated)
    },
  })

  const fieldsLocked = status === "Reviewed" || status === "Closed"
  const editable = canEdit && !fieldsLocked
  const showForm = !!interview || canEdit

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!editable) return
    const action: InterviewAction | null = self
      ? "submit"
      : status === "Submitted" || status === "NotStarted" || status === "Draft" ? "record" : null
    if (action) mutation.mutate(action)
  }

  return <section className="space-y-3 rounded-lg border p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="font-semibold">Exit interview</h3>
        <p className="text-sm text-muted-foreground">
          Exit feedback is voluntary, is not a separation condition, and does not block clearance.
        </p>
      </div>
      <p className="text-sm font-medium">{statusLabel(status)}</p>
    </div>
    {fieldsLocked && <p className="text-sm text-muted-foreground">This exit interview is locked for editing.</p>}
    {!self && status === "Submitted" && <p className="text-sm text-muted-foreground">
      The exit interview has been submitted and can be reviewed or updated by HR.
    </p>}
    {self && status === "Submitted" && <p className="text-sm text-muted-foreground">
      You can update and resubmit your feedback until HR reviews it.
    </p>}
    {!showForm && <p className="text-sm text-muted-foreground">No exit interview has been recorded.</p>}
    {showForm && <form className="grid gap-3" onSubmit={submit}>
      {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Interview date
          <Input type="date" disabled={!editable} value={interviewDate}
            onChange={event => setInterviewDate(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm">Interviewer
          <Input maxLength={150} disabled={!editable} value={interviewer}
            onChange={event => setInterviewer(event.target.value)} />
        </label>
      </div>
      <label className="grid gap-1 text-sm">Reason for leaving
        <Input maxLength={500} disabled={!editable} value={reason}
          onChange={event => setReason(event.target.value)} />
      </label>
      <p className="text-sm text-muted-foreground">
        Provide at least one structured feedback field before submitting or recording the interview.
      </p>
      <label className="grid gap-1 text-sm">What went well
        <textarea rows={3} maxLength={2000} disabled={!editable} value={whatWentWell}
          className="min-h-20 w-full rounded-md border border-input px-3 py-2 text-sm disabled:opacity-50"
          onChange={event => setWhatWentWell(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">What could improve
        <textarea rows={3} maxLength={2000} disabled={!editable} value={whatCouldImprove}
          className="min-h-20 w-full rounded-md border border-input px-3 py-2 text-sm disabled:opacity-50"
          onChange={event => setWhatCouldImprove(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">Suggestions
        <textarea rows={3} maxLength={2000} disabled={!editable} value={suggestions}
          className="min-h-20 w-full rounded-md border border-input px-3 py-2 text-sm disabled:opacity-50"
          onChange={event => setSuggestions(event.target.value)} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm">Overall rating
          <Select aria-label="Overall rating" disabled={!editable} value={overallRating}
            onChange={event => setOverallRating(event.target.value)}>
            <option value="">No rating</option>
            {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}
          </Select>
        </label>
        <label className="grid gap-1 text-sm">Management rating
          <Select aria-label="Management rating" disabled={!editable} value={managementRating}
            onChange={event => setManagementRating(event.target.value)}>
            <option value="">No rating</option>
            {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}
          </Select>
        </label>
        <label className="grid gap-1 text-sm">Work environment rating
          <Select aria-label="Work environment rating" disabled={!editable} value={workEnvironmentRating}
            onChange={event => setWorkEnvironmentRating(event.target.value)}>
            <option value="">No rating</option>
            {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value}</option>)}
          </Select>
        </label>
      </div>
      <label className="grid gap-1 text-sm">Additional comments
        <textarea rows={2} maxLength={2000} disabled={!editable} value={comments}
          className="min-h-16 w-full rounded-md border border-input px-3 py-2 text-sm disabled:opacity-50"
          onChange={event => setComments(event.target.value)} />
      </label>
      {confidential && <label className="grid gap-1 text-sm">Restricted HR notes (confidential)
        <textarea rows={2} maxLength={2000} disabled={!editable} value={hrNotes}
          className="min-h-16 w-full rounded-md border border-input px-3 py-2 text-sm disabled:opacity-50"
          onChange={event => setHrNotes(event.target.value)} />
      </label>}
      {!self && !confidential && interview?.hasHrNotes && <p className="text-sm text-muted-foreground">
        Restricted HR notes are recorded and visible only to authorized HR staff.
      </p>}
      <div className="flex flex-wrap gap-2">
        {self && editable && (status === "NotStarted" || status === "Draft") &&
          <Button type="button" variant="outline" disabled={mutation.isPending}
            onClick={() => mutation.mutate("draft")}>Save draft</Button>}
        {self && editable && <Button type="submit" disabled={mutation.isPending}>
          {status === "Submitted" ? "Submit updates" : "Submit feedback"}
        </Button>}
        {!self && editable && (status === "NotStarted" || status === "Draft") &&
          <Button type="button" variant="outline" disabled={mutation.isPending}
            onClick={() => mutation.mutate("draft")}>Save draft</Button>}
        {!self && editable && (status === "NotStarted" || status === "Draft" || status === "Submitted") &&
          <Button type="submit" disabled={mutation.isPending}>
            {status === "Submitted" ? "Update record" : "Record exit interview"}
          </Button>}
        {!self && canEdit && status === "Submitted" &&
          <Button type="button" variant="outline" disabled={mutation.isPending}
            onClick={() => mutation.mutate("review")}>Review exit interview</Button>}
        {!self && canEdit && status === "Reviewed" &&
          <Button type="button" disabled={mutation.isPending}
            onClick={() => mutation.mutate("close")}>Close exit interview</Button>}
      </div>
    </form>}
  </section>
}
