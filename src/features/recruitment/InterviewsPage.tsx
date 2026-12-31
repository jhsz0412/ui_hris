import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyIds, useCompanyGeneration, useWriteCompanyId } from "@/services/company-context"
import {
  interviewsApi,
  type Competency,
  type InterviewFilter,
  type InterviewOptions,
  type InterviewRating,
  type Scorecard,
} from "./interviews-api"

export default function InterviewsPage() {
  return <InterviewsPageContent mine={false} />
}

export function MyInterviewsPage() {
  return <InterviewsPageContent mine />
}

function InterviewsPageContent({ mine }: { mine: boolean }) {
  const companyIds = useCompanyIds()
  const company = companyIds.length === 1 ? companyIds[0] : null
  const generation = useCompanyGeneration()
  const canWrite = usePermission("recruitment.interviews.manage")
  const canEvaluate = usePermission("recruitment.interviews.own")
  const writeCompany = useWriteCompanyId()
  return <div className="space-y-6">
    <PageHeader title={mine ? "My Interviews" : "Interviews"}
      description={mine ? "Review assigned interviews and submit your independent scorecards." : "Schedule interviews, track attendance, and review authorized evaluations."} />
    {company
      ? <InterviewWorkspace key={`${company}:${generation}:${mine}`} company={company} mine={mine}
        canManage={canWrite && company === writeCompany} canEvaluate={canEvaluate} />
      : <Alert>Select one company to view recruitment interviews.</Alert>}
  </div>
}

function InterviewWorkspace({ company, mine, canManage, canEvaluate }: {
  company: string; mine: boolean; canManage: boolean; canEvaluate: boolean
}) {
  const api = interviewsApi(company)
  const client = useQueryClient()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showSchedule, setShowSchedule] = useState(false)
  const [showTemplates, setShowTemplates] = useState(false)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [status, setStatus] = useState("")
  const filters: InterviewFilter = { from, to, status }
  const options = useQuery({
    queryKey: ["recruitment-interviews", company, "options"],
    queryFn: ({ signal }) => api.options(signal),
    enabled: !mine,
  })
  const rows = useQuery({
    queryKey: ["recruitment-interviews", company, mine ? "mine" : "list", filters],
    queryFn: ({ signal }) => api.list(filters, mine, signal),
  })
  const refresh = async (id?: string) => {
    await client.invalidateQueries({ queryKey: ["recruitment-interviews", company] })
    if (id) await client.invalidateQueries({ queryKey: ["recruitment-interviews", company, id] })
  }

  return <>
    <DirectorySurface title={mine ? "Assigned interviews" : "Interview calendar"}
      toolbar={<div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="From" htmlFor="interview-from"><Input id="interview-from" type="date" value={from} onChange={event => setFrom(event.target.value)} /></FormField>
          <FormField label="Through" htmlFor="interview-to"><Input id="interview-to" type="date" value={to} onChange={event => setTo(event.target.value)} /></FormField>
          <FormField label="Status" htmlFor="interview-status"><Select id="interview-status" value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All</option><option value="Scheduled">Scheduled</option><option value="Rescheduled">Rescheduled</option>
            <option value="Cancelled">Cancelled</option><option value="Completed">Completed</option>
          </Select></FormField>
          {canManage && !mine && <div className="flex items-end gap-2">
            <Button type="button" onClick={() => setShowSchedule(true)}>Schedule interview</Button>
            <Button type="button" variant="outline" onClick={() => setShowTemplates(true)}>Scorecards</Button>
          </div>}
        </div>
        {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
      </div>}>
      {rows.isPending ? <LoadingState rows={3}>Loading interviews…</LoadingState>
        : rows.isError ? <ErrorState className="p-4" message={rows.error.message} onRetry={() => void rows.refetch()} />
          : rows.data?.length ? <DirectoryRows rows={rows.data} label="Recruitment interviews" columns={[
            { key: "candidate", label: "Candidate", primary: true, cell: row => <div>
              <Button type="button" variant="link" onClick={() => setSelectedId(row.id)}>{row.candidateName}</Button>
              <div className="text-xs text-muted-foreground">{row.applicationNumber} · {row.vacancyTitle}</div>
            </div> },
            { key: "time", label: "Date and time", cell: row => <div>
              <div>{displayTime(row.startsAtUtc, row.timeZoneId)}</div>
              <div className="text-xs text-muted-foreground">Round {row.round} · {row.typeName}</div>
            </div> },
            { key: "interviewers", label: "Interviewers", cell: row => row.interviewers.map(person => person.name).join(", ") },
            { key: "status", label: "Status", cell: row => <Badge variant={row.status === "Cancelled" ? "muted" : "outline"}>{row.status}</Badge> },
          ]} /> : <EmptyState title="No interviews match these filters" />}
    </DirectorySurface>
    {showSchedule && options.data && <ScheduleDialog api={api} options={options.data}
      onClose={() => setShowSchedule(false)} onSaved={() => { setShowSchedule(false); void refresh() }} />}
    {showTemplates && <ScorecardTemplates api={api} onClose={() => setShowTemplates(false)} />}
    {selectedId && <InterviewDialog key={selectedId} api={api} company={company} id={selectedId} mine={mine}
      canManage={canManage && !mine} canEvaluate={canEvaluate && mine}
      onClose={() => setSelectedId(null)} onChanged={() => void refresh(selectedId)} />}
  </>
}

function ScheduleDialog({ api, options, onClose, onSaved }: {
  api: ReturnType<typeof interviewsApi>; options: InterviewOptions; onClose: () => void; onSaved: () => void
}) {
  const [applicationId, setApplicationId] = useState("")
  const [typeId, setTypeId] = useState("")
  const [round, setRound] = useState("1")
  const [start, setStart] = useState("")
  const [end, setEnd] = useState("")
  const [interviewerIds, setInterviewerIds] = useState<string[]>([])
  const [scorecardTemplateId, setScorecardTemplateId] = useState("")
  const [location, setLocation] = useState("")
  const [meetingUrl, setMeetingUrl] = useState("")
  const [instructions, setInstructions] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const templates = options.scorecards.filter(item => item.typeId === typeId)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError("")
    setBusy(true)
    try {
      await api.schedule({
        applicationId, round: Number(round), typeId, startsAtLocal: start, endsAtLocal: end,
        interviewerIds, location: location.trim() || null, meetingUrl: meetingUrl.trim() || null,
        instructions: instructions.trim() || null, scorecardTemplateId: scorecardTemplateId || null,
      })
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to schedule the interview.")
    } finally { setBusy(false) }
  }
  return <Dialog title="Schedule interview" size="lg" onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={event => void submit(event)}>
      <p className="text-sm text-muted-foreground">Times are entered in {options.timeZoneId}. Published interviewer schedules and other interviews are checked before saving.</p>
      <FormField label="Application" htmlFor="interview-application" required>
        <SearchableSelect id="interview-application" value={applicationId} onValueChange={nextValue => setApplicationId(nextValue)}
          required placeholder="Select an interview-stage application"
          options={options.applications.map(item => ({ value: item.id, label: `${item.number} · ${item.candidateName} · ${item.vacancyTitle} (${item.stage})` }))} />
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Interview type" htmlFor="interview-type" required>
          <SearchableSelect id="interview-type" value={typeId}
            onValueChange={nextValue => { setTypeId(nextValue); setScorecardTemplateId("") }} required
            placeholder="Select type"
            options={options.types.map(item => ({ value: item.id, label: item.name }))} />
        </FormField>
        <FormField label="Round" htmlFor="interview-round" required>
          <Input id="interview-round" type="number" min={1} max={10} value={round} onChange={event => setRound(event.target.value)} required />
        </FormField>
        <FormField label="Starts at" htmlFor="interview-start" required>
          <Input id="interview-start" type="datetime-local" value={start} onChange={event => setStart(event.target.value)} required />
        </FormField>
        <FormField label="Ends at" htmlFor="interview-end" required>
          <Input id="interview-end" type="datetime-local" value={end} onChange={event => setEnd(event.target.value)} required />
        </FormField>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Interviewers (select 1–10)</legend>
        <div className="grid gap-2 sm:grid-cols-2">{options.interviewers.map(item => <label key={item.id} className="flex items-center gap-2 text-sm">
          <Checkbox checked={interviewerIds.includes(item.id)} onChange={event => setInterviewerIds(current =>
            event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />{item.name}
        </label>)}</div>
      </fieldset>
      {typeId && <FormField label="Evaluation scorecard (optional)" htmlFor="interview-scorecard">
        <SearchableSelect id="interview-scorecard" value={scorecardTemplateId}
          onValueChange={nextValue => setScorecardTemplateId(nextValue)} placeholder="No scorecard"
          options={templates.map(item => ({ value: item.id, label: item.name }))} />
      </FormField>}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Physical location" htmlFor="interview-location"><Input id="interview-location" maxLength={300} value={location} onChange={event => setLocation(event.target.value)} /></FormField>
        <FormField label="Online meeting URL (HTTPS)" htmlFor="interview-url"><Input id="interview-url" type="url" maxLength={1000} value={meetingUrl} onChange={event => setMeetingUrl(event.target.value)} /></FormField>
      </div>
      <FormField label="Instructions" htmlFor="interview-instructions"><Textarea id="interview-instructions" maxLength={2000}
        value={instructions} onChange={event => setInstructions(event.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy || !applicationId || !typeId || !start || !end || interviewerIds.length === 0}>
          {busy ? "Scheduling…" : "Schedule interview"}
        </Button></DialogActions>
    </form>
  </Dialog>
}

function ScorecardTemplates({ api, onClose }: { api: ReturnType<typeof interviewsApi>; onClose: () => void }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["recruitment-interviews", "templates"], queryFn: ({ signal }) => api.templates(signal) })
  const [selected, setSelected] = useState<Scorecard | null>(null)
  const [name, setName] = useState("")
  const [typeId, setTypeId] = useState("")
  const [competencies, setCompetencies] = useState<Competency[]>([])
  const [active, setActive] = useState(true)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const options = useQuery({ queryKey: ["recruitment-interviews", "template-options"], queryFn: ({ signal }) => api.options(signal) })
  const edit = (template: Scorecard | null) => {
    setEditing(true)
    setSelected(template)
    setName(template?.name ?? "")
    setTypeId(template?.typeId ?? "")
    setCompetencies(template?.competencies ?? [])
    setActive(template?.isActive ?? true)
    setError("")
  }
  const save = async () => {
    setError(""); setBusy(true)
    try {
      await api.saveTemplate(selected?.id ?? null, {
        name, typeId, competencies, isActive: active, rowVersion: selected?.rowVersion ?? null,
      })
      await client.invalidateQueries({ queryKey: ["recruitment-interviews", "templates"] })
      setEditing(false)
      setSelected(null)
      setName("")
      setTypeId("")
      setCompetencies([])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the scorecard.")
    } finally { setBusy(false) }
  }
  return <Dialog title="Evaluation scorecards" size="lg" onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-4">
      {query.isError && <Alert variant="destructive">{query.error.message}</Alert>}
      {query.data?.map(template => <div key={template.id} className="flex items-center justify-between gap-3 rounded border border-border p-2">
        <div><p className="font-medium">{template.name}</p><p className="text-xs text-muted-foreground">{template.competencies.length} competencies</p></div>
        <Button type="button" size="sm" variant="outline" onClick={() => edit(template)}>Edit</Button>
      </div>)}
      <Button type="button" variant="outline" onClick={() => edit(null)}>New scorecard</Button>
      {editing && <section className="space-y-3 rounded border border-border p-3">
        <FormField label="Scorecard name" htmlFor="scorecard-name" required><Input id="scorecard-name" maxLength={100} value={name} onChange={event => setName(event.target.value)} /></FormField>
        <FormField label="Interview type" htmlFor="scorecard-type" required><SearchableSelect id="scorecard-type" value={typeId} onValueChange={nextValue => setTypeId(nextValue)}
          placeholder="Select type"
          options={options.data?.types.map(item => ({ value: item.id, label: item.name }))} /></FormField>
        {competencies.map((item, index) => <div key={item.id} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <FormField label={`Competency ${index + 1}`} htmlFor={`competency-${item.id}`} required>
            <Input id={`competency-${item.id}`} maxLength={120} value={item.name} onChange={event => setCompetencies(current =>
              current.map(value => value.id === item.id ? { ...value, name: event.target.value } : value))} />
          </FormField>
          <FormField label="Description" htmlFor={`competency-desc-${item.id}`}>
            <Input id={`competency-desc-${item.id}`} maxLength={500} value={item.description ?? ""} onChange={event => setCompetencies(current =>
              current.map(value => value.id === item.id ? { ...value, description: event.target.value || null } : value))} />
          </FormField>
          <Button type="button" size="sm" variant="ghost" onClick={() => setCompetencies(current => current.filter(value => value.id !== item.id))}>Remove</Button>
        </div>)}
        <Button type="button" size="sm" variant="outline" disabled={competencies.length >= 20}
          onClick={() => setCompetencies(current => [...current, { id: crypto.randomUUID(), name: "", description: null }])}>Add competency</Button>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={active} onChange={event => setActive(event.target.checked)} /> Active for new interviews</label>
        {error && <Alert variant="destructive">{error}</Alert>}
        <Button type="button" disabled={busy || !name.trim() || !typeId || competencies.length === 0} onClick={() => void save()}>
          {busy ? "Saving…" : "Save scorecard"}
        </Button>
      </section>}
    </div>
  </Dialog>
}

function InterviewDialog({ api, company, id, mine, canManage, canEvaluate, onClose, onChanged }: {
  api: ReturnType<typeof interviewsApi>; company: string; id: string; mine: boolean; canManage: boolean; canEvaluate: boolean
  onClose: () => void; onChanged: () => void
}) {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ["recruitment-interviews", company, id],
    queryFn: ({ signal }) => api.detail(id, mine, signal),
  })
  const detail = query.data
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [editStart, setEditStart] = useState<string | null>(null)
  const [editEnd, setEditEnd] = useState<string | null>(null)
  const [editLocation, setEditLocation] = useState<string | null>(null)
  const [editMeetingUrl, setEditMeetingUrl] = useState<string | null>(null)
  const [editInstructions, setEditInstructions] = useState<string | null>(null)
  const [ratingsEdit, setRatings] = useState<InterviewRating[] | null>(null)
  const [summaryEdit, setSummary] = useState<string | null>(null)
  const [recommendationEdit, setRecommendation] = useState<string | null>(null)
  const evaluation = mine ? detail?.evaluations[0] : undefined
  const ratings = ratingsEdit ?? evaluation?.ratings ?? []
  const summary = summaryEdit ?? evaluation?.summary ?? ""
  const recommendation = recommendationEdit ?? evaluation?.recommendation ?? "Mixed"
  const run = async (action: () => Promise<unknown>) => {
    setError(""); setBusy(true)
    try {
      await action()
      await client.invalidateQueries({ queryKey: ["recruitment-interviews", company] })
      await query.refetch()
      onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update this interview.")
    } finally { setBusy(false) }
  }
  const interview = detail?.interview
  const scorecard = detail?.scorecard
  const submitted = evaluation?.status === "Submitted"
  const start = editStart ?? (interview ? toLocalDateTime(interview.startsAtUtc, interview.timeZoneId) : "")
  const end = editEnd ?? (interview ? toLocalDateTime(interview.endsAtUtc, interview.timeZoneId) : "")
  const location = editLocation ?? interview?.location ?? ""
  const meetingUrl = editMeetingUrl ?? interview?.meetingUrl ?? ""
  const instructions = editInstructions ?? interview?.instructions ?? ""
  return <Dialog title={interview?.candidateName ?? "Interview"} size="lg" onClose={() => { if (!busy) onClose() }}>
    {query.isPending ? <LoadingState className="p-0">Loading interview…</LoadingState>
      : query.isError ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} />
        : detail && interview && <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={interview.status === "Cancelled" ? "muted" : "outline"}>{interview.status}</Badge>
            <span className="text-sm">{interview.applicationNumber} · {interview.vacancyTitle} · Round {interview.round} · {interview.typeName}</span>
          </div>
          <section className="space-y-1 rounded border border-border p-3 text-sm">
            <p><strong>When:</strong> {displayTime(interview.startsAtUtc, interview.timeZoneId)} – {displayTime(interview.endsAtUtc, interview.timeZoneId)}</p>
            <p><strong>Interviewers:</strong> {interview.interviewers.map(person => person.name).join(", ")}</p>
            <p><strong>Candidate confirmation:</strong> {interview.candidateConfirmation} · <strong>Attendance:</strong> {interview.attendance}</p>
            {interview.location && <p><strong>Location:</strong> {interview.location}</p>}
            {interview.meetingUrl && <p><strong>Meeting:</strong> <a className="underline" href={interview.meetingUrl} target="_blank" rel="noreferrer">Open secure meeting link</a></p>}
            {interview.instructions && <p><strong>Instructions:</strong> {interview.instructions}</p>}
          </section>
          {canManage && interview.status !== "Cancelled" && interview.status !== "Completed" && <section className="space-y-3 rounded border border-border p-3">
            <h3 className="text-base font-semibold">Reschedule interview</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Starts at (company time)" htmlFor="reschedule-start"><Input id="reschedule-start" type="datetime-local" value={start} onChange={event => setEditStart(event.target.value)} /></FormField>
              <FormField label="Ends at (company time)" htmlFor="reschedule-end"><Input id="reschedule-end" type="datetime-local" value={end} onChange={event => setEditEnd(event.target.value)} /></FormField>
              <FormField label="Location" htmlFor="reschedule-location"><Input id="reschedule-location" value={location} onChange={event => setEditLocation(event.target.value)} /></FormField>
              <FormField label="Meeting URL" htmlFor="reschedule-url"><Input id="reschedule-url" type="url" value={meetingUrl} onChange={event => setEditMeetingUrl(event.target.value)} /></FormField>
            </div>
            <FormField label="Instructions" htmlFor="reschedule-instructions"><Input id="reschedule-instructions" value={instructions} onChange={event => setEditInstructions(event.target.value)} /></FormField>
            <Button type="button" variant="outline" disabled={busy || (!editStart && !editEnd && !editLocation && !editMeetingUrl && !editInstructions)}
              onClick={() => void run(() => api.reschedule(id, {
                startsAtLocal: start, endsAtLocal: end, location: location.trim() || null,
                meetingUrl: meetingUrl.trim() || null, instructions: instructions.trim() || null, rowVersion: interview.rowVersion,
              }))}>Save reschedule</Button>
          </section>}
          {canManage && interview.status !== "Cancelled" && interview.status !== "Completed" && <section className="grid gap-3 rounded border border-border p-3 sm:grid-cols-2">
            <div className="space-y-2"><h3 className="text-base font-semibold">Candidate confirmation</h3>
              <Select aria-label="Candidate confirmation" value={interview.candidateConfirmation}
                onChange={event => void run(() => api.confirm(id, event.target.value, interview.rowVersion))}>
                <option value="Pending">Pending</option><option value="Confirmed">Confirmed</option><option value="Declined">Declined</option>
              </Select>
            </div>
            <div className="space-y-2"><h3 className="text-base font-semibold">Attendance</h3>
              <Select aria-label="Interview attendance" value={interview.attendance}
                onChange={event => void run(() => api.attendance(id, event.target.value, interview.rowVersion))}>
                <option value="Pending">Pending</option><option value="Attended">Attended</option><option value="NoShow">No show</option>
              </Select>
            </div>
          </section>}
          {canManage && interview.status !== "Cancelled" && interview.status !== "Completed" && <section className="space-y-2 rounded border border-border p-3">
            <h3 className="text-base font-semibold">Cancel interview</h3>
            <FormField label="Reason" htmlFor="interview-cancel-reason" required><Input id="interview-cancel-reason" maxLength={500}
              value={cancelReason} onChange={event => setCancelReason(event.target.value)} /></FormField>
            <Button type="button" variant="destructive" disabled={busy || !cancelReason.trim()}
              onClick={() => void run(() => api.cancel(id, cancelReason, interview.rowVersion))}>Cancel interview</Button>
          </section>}
          {canEvaluate && scorecard && interview.status !== "Cancelled" && <section className="space-y-3 rounded border border-border p-3">
            <h3 className="text-base font-semibold">My evaluation · {scorecard.name}</h3>
            {scorecard.competencies.map(item => {
              const rating = ratings.find(value => value.competencyId === item.id)
              return <div key={item.id} className="grid gap-2 sm:grid-cols-[1fr_8rem_1fr]">
                <div><p className="text-sm font-medium">{item.name}</p>{item.description && <p className="text-xs text-muted-foreground">{item.description}</p>}</div>
                <FormField label="Rating (1–5)" htmlFor={`rating-${item.id}`}><Input id={`rating-${item.id}`} type="number" min={1} max={5}
                  value={rating?.score ?? ""} disabled={submitted} onChange={event => setRatings(current => {
                    const next = current ?? evaluation?.ratings ?? []
                    const updated = next.filter(value => value.competencyId !== item.id)
                    return event.target.value ? [...updated, { competencyId: item.id, score: Number(event.target.value), comment: rating?.comment ?? null }] : updated
                  })} /></FormField>
                <FormField label="Comment" htmlFor={`rating-comment-${item.id}`}><Input id={`rating-comment-${item.id}`} maxLength={1000}
                  value={rating?.comment ?? ""} disabled={submitted || !rating} onChange={event => setRatings(current => {
                    const next = current ?? evaluation?.ratings ?? []
                    const existing = next.find(value => value.competencyId === item.id)
                    const updated = next.filter(value => value.competencyId !== item.id)
                    return [...updated, { competencyId: item.id, score: existing?.score ?? 0, comment: event.target.value || null }]
                  })} /></FormField>
              </div>
            })}
            <FormField label="Overall summary" htmlFor="evaluation-summary"><Textarea id="evaluation-summary" maxLength={2000} disabled={submitted}
              value={summary} onChange={event => setSummary(event.target.value)} /></FormField>
            <FormField label="Recommendation" htmlFor="evaluation-recommendation"><Select id="evaluation-recommendation" disabled={submitted}
              value={recommendation} onChange={event => setRecommendation(event.target.value)}>
              <option value="StrongNo">Strong no</option><option value="No">No</option><option value="Mixed">Mixed</option>
              <option value="Yes">Yes</option><option value="StrongYes">Strong yes</option>
            </Select></FormField>
            {submitted ? <p className="text-sm text-muted-foreground">Submitted evaluations are immutable.</p> : <div className="flex gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => void saveEvaluation(false)}>Save draft</Button>
              <Button type="button" disabled={busy} onClick={() => void saveEvaluation(true)}>Submit evaluation</Button>
            </div>}
          </section>}
          {detail.evaluations.length > 0 && <section className="space-y-2">
            <h3 className="text-base font-semibold">Authorized evaluation summaries</h3>
            {detail.evaluations.map(item => <article key={item.id} className="rounded border border-border p-3 text-sm">
              <p className="font-medium">{item.evaluatorName} · {item.status}{item.recommendation ? ` · ${item.recommendation}` : ""}</p>
              {item.summary && <p>{item.summary}</p>}
              <ul className="mt-1 list-disc pl-5">{item.ratings.map(rating => <li key={rating.competencyId}>Rating {rating.score}{rating.comment ? ` — ${rating.comment}` : ""}</li>)}</ul>
            </article>)}
          </section>}
          <section className="space-y-2">
            <h3 className="text-base font-semibold">Interview history</h3>
            {detail.history.map(item => <div key={item.id} className="rounded border border-border p-2 text-sm">
              <div className="flex justify-between gap-2"><span>{item.action}</span><time dateTime={item.occurredAtUtc}>{new Date(item.occurredAtUtc).toLocaleString()}</time></div>
              {item.note && <p className="text-muted-foreground">{item.note}</p>}
            </div>)}
          </section>
          {error && <Alert variant="destructive">{error}</Alert>}
        </div>}
  </Dialog>

  function saveEvaluation(submit: boolean) {
    if (!detail?.scorecard) return
    return run(() => api.evaluation(id, {
      ratings, summary, recommendation, submit, rowVersion: evaluation?.rowVersion ?? null,
    }))
  }
}

function displayTime(value: string, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
}

function toLocalDateTime(value: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value)).reduce<Record<string, string>>((result, part) => {
    if (part.type !== "literal") result[part.type] = part.value
    return result
  }, {})
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
