import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState } from "react"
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
import { pipelineApi, type PipelineOptions, type ScreeningConfig } from "./pipeline-api"

export default function RecruitmentPipelinePage() {
  const companyIds = useCompanyIds()
  const company = companyIds.length === 1 ? companyIds[0] : null
  const generation = useCompanyGeneration()
  const canWrite = usePermission("recruitment.pipeline.manage")
  const writeCompany = useWriteCompanyId()
  return <div className="space-y-6">
    <PageHeader title="Recruitment Pipeline" description="Review applications, screening evidence, recruiter assignments, and stage progress." />
    {company
      ? <PipelineWorkspace key={`${company}:${generation}`} company={company} canManage={canWrite && company === writeCompany} />
      : <Alert>Select one company to view its recruitment pipeline.</Alert>}
  </div>
}

function PipelineWorkspace({ company, canManage }: { company: string; canManage: boolean }) {
  const api = pipelineApi(company)
  const client = useQueryClient()
  const [vacancy, setVacancy] = useState("")
  const [recruiter, setRecruiter] = useState("")
  const [stage, setStage] = useState("")
  const [source, setSource] = useState("")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [includeClosed, setIncludeClosed] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [screeningVacancy, setScreeningVacancy] = useState("")
  const options = useQuery({ queryKey: ["recruitment-pipeline", company, "options"], queryFn: ({ signal }) => api.options(signal) })
  const filters = { vacancyId: vacancy, recruiterId: recruiter, stageId: stage, sourceId: source, from, to, includeClosed, offset: "0" }
  const rows = useQuery({
    queryKey: ["recruitment-pipeline", company, "list", filters],
    queryFn: ({ signal }) => api.list(filters, signal),
  })
  const mayManageCompany = canManage && options.data?.canManageCompany === true
  const refresh = async (id?: string) => {
    await client.invalidateQueries({ queryKey: ["recruitment-pipeline", company] })
    if (id) await client.invalidateQueries({ queryKey: ["recruitment-pipeline", company, id] })
  }

  return <>
    <DirectorySurface title="Applications" toolbar={<div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect id="pipeline-vacancy" label="Vacancy" value={vacancy} options={options.data?.vacancies ?? []} change={setVacancy} />
        <FilterSelect id="pipeline-stage" label="Stage" value={stage} options={options.data?.stages ?? []} change={setStage} />
        <FilterSelect id="pipeline-recruiter" label="Recruiter" value={recruiter} options={options.data?.recruiters ?? []} change={setRecruiter} />
        <FilterSelect id="pipeline-source" label="Source" value={source} options={options.data?.sources ?? []} change={setSource} />
        <FormField label="Submitted from" htmlFor="pipeline-from"><Input id="pipeline-from" type="date" value={from} onChange={event => setFrom(event.target.value)} /></FormField>
        <FormField label="Submitted through" htmlFor="pipeline-to"><Input id="pipeline-to" type="date" value={to} onChange={event => setTo(event.target.value)} /></FormField>
        <label className="flex items-end gap-2 pb-2 text-sm"><Checkbox checked={includeClosed} onChange={event => setIncludeClosed(event.target.checked)} /> Include closed applications</label>
      </div>
      {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
      {mayManageCompany && <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
        <div className="min-w-64 flex-1">
          <FilterSelect id="screening-vacancy" label="Screening configuration" value={screeningVacancy}
            options={options.data?.vacancies ?? []} change={setScreeningVacancy} optional />
        </div>
        {screeningVacancy && <ScreeningSettings key={screeningVacancy} api={api} vacancyId={screeningVacancy}
          onSaved={() => void refresh()} />}
      </div>}
    </div>}>
      {rows.isPending ? <LoadingState rows={3}>Loading applications…</LoadingState>
        : rows.isError ? <ErrorState className="p-4" message={rows.error.message} onRetry={() => void rows.refetch()} />
          : rows.data?.length ? <DirectoryRows rows={rows.data} label="Recruitment applications" columns={[
            { key: "candidate", label: "Candidate", primary: true, cell: row => <div>
              <Button type="button" variant="link" onClick={() => setSelectedId(row.id)}>{row.candidateName}</Button>
              <div className="text-xs text-muted-foreground">{row.number} · {row.vacancyTitle}</div>
            </div> },
            { key: "stage", label: "Stage", cell: row => <Badge variant={row.overdue ? "warning" : "outline"}>{row.stage}{row.overdue ? " · overdue" : ""}</Badge> },
            { key: "recruiter", label: "Recruiter", cell: row => row.recruiterName ?? "Unassigned" },
            { key: "duration", label: "Stage duration", cell: row => `${row.stageDays} days` },
          ]} /> : <EmptyState title="No applications match these filters" />}
    </DirectorySurface>
    {selectedId && <ApplicationDialog key={selectedId} id={selectedId} company={company}
      options={options.data} canManage={canManage} canManageCompany={mayManageCompany}
      onClose={() => setSelectedId(null)} onChanged={() => void refresh(selectedId)} />}
  </>
}

function FilterSelect({ id, label, value, options, change, optional = true }: {
  id: string; label: string; value: string; options: { id: string; name: string }[]; change: (value: string) => void; optional?: boolean
}) {
  return <FormField label={label} htmlFor={id}>
    <SearchableSelect id={id} value={value} onValueChange={nextValue => change(nextValue)} required={!optional}
      placeholder={optional ? "All" : "Select"}
      options={options.map(item => ({ value: item.id, label: item.name }))} />
  </FormField>
}

function ScreeningSettings({ api, vacancyId, onSaved }: {
  api: ReturnType<typeof pipelineApi>; vacancyId: string; onSaved: () => void
}) {
  const query = useQuery({ queryKey: ["recruitment-screening", vacancyId], queryFn: ({ signal }) => api.screening(vacancyId, signal) })
  const [edited, setEdited] = useState<ScreeningConfig | null>(null)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const config = edited ?? query.data
  if (query.isPending) return <LoadingState className="p-0">Loading screening configuration…</LoadingState>
  if (query.isError) return <Alert variant="destructive">{query.error.message}</Alert>
  if (!config) return null
  const save = async () => {
    setError("")
    setSaving(true)
    try {
      const saved = await api.saveScreening(vacancyId, config)
      setEdited(saved)
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save screening configuration.")
    } finally { setSaving(false) }
  }
  const update = (next: ScreeningConfig) => setEdited(next)
  return <div className="w-full space-y-3 rounded-lg border border-border p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Screening questions</h3>
      <Button type="button" size="sm" variant="outline" disabled={saving || config.questions.length >= 20}
        onClick={() => update({ ...config, questions: [...config.questions, { id: crypto.randomUUID(), prompt: "", required: true }] })}>
        Add question
      </Button>
    </div>
    {config.questions.map((question, index) => <div key={question.id} className="flex flex-wrap items-end gap-2">
      <div className="min-w-56 flex-1"><FormField label={`Question ${index + 1}`} htmlFor={`question-${question.id}`}>
        <Input id={`question-${question.id}`} maxLength={400} value={question.prompt}
          onChange={event => update({ ...config, questions: config.questions.map(item => item.id === question.id ? { ...item, prompt: event.target.value } : item) })} />
      </FormField></div>
      <label className="flex items-center gap-2 pb-2 text-sm"><Checkbox checked={question.required}
        onChange={event => update({ ...config, questions: config.questions.map(item => item.id === question.id ? { ...item, required: event.target.checked } : item) })} /> Required</label>
      <Button type="button" size="sm" variant="ghost" onClick={() => update({ ...config, questions: config.questions.filter(item => item.id !== question.id) })}>Remove</Button>
    </div>)}
    <FormField label="Screening criteria (one per line)" htmlFor="screening-criteria">
      <Textarea id="screening-criteria"
        value={config.criteria.join("\n")} onChange={event => update({ ...config, criteria: event.target.value.split(/\r?\n/) })} />
    </FormField>
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label="Stage target days" htmlFor="screening-target-days"><Input id="screening-target-days" type="number" min={1} max={365}
        value={config.stageTargetDays} onChange={event => update({ ...config, stageTargetDays: Number(event.target.value) })} /></FormField>
      <label className="flex items-center gap-2 pt-6 text-sm"><Checkbox checked={config.allowReapplication}
        onChange={event => update({ ...config, allowReapplication: event.target.checked })} /> Allow reapplication</label>
    </div>
    {error && <Alert variant="destructive">{error}</Alert>}
    <Button type="button" size="sm" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save screening configuration"}</Button>
  </div>
}

function ApplicationDialog({ id, company, options, canManage, canManageCompany, onClose, onChanged }: {
  id: string; company: string; options?: PipelineOptions; canManage: boolean; canManageCompany: boolean; onClose: () => void; onChanged: () => void
}) {
  const api = pipelineApi(company)
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["recruitment-pipeline", company, id], queryFn: ({ signal }) => api.get(id, signal) })
  const detail = query.data
  const [editedAnswers, setAnswers] = useState<Record<string, string> | null>(null)
  const [editedRecommendation, setRecommendation] = useState<string | null>(null)
  const [screeningNote, setScreeningNote] = useState("")
  const [outcome, setOutcome] = useState<"Rejected" | "Withdrawn">("Rejected")
  const [reasonId, setReasonId] = useState("")
  const [note, setNote] = useState("")
  const [recruiterId, setRecruiterId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const answers = editedAnswers ?? Object.fromEntries((detail?.screening.answers ?? [])
    .map(answer => [answer.questionId, answer.answer ?? ""]))
  const recommendation = editedRecommendation ?? detail?.recommendation ?? "NeedsReview"
  const assignedRecruiterId = recruiterId ?? detail?.application.recruiterId ?? ""
  const act = async (action: () => Promise<unknown>) => {
    if (!detail) return
    setBusy(true); setError("")
    try {
      await action()
      await client.invalidateQueries({ queryKey: ["recruitment-pipeline", company] })
      await query.refetch()
      onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update this application.")
    } finally { setBusy(false) }
  }

  return <Dialog title={detail?.application.candidateName ?? "Application"} size="lg" onClose={() => { if (!busy) onClose() }}>
    {query.isPending ? <LoadingState className="p-0">Loading application…</LoadingState>
      : query.isError ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} />
        : detail && <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2"><Badge variant={detail.application.overdue ? "warning" : "outline"}>{detail.application.stage}</Badge>
            <span className="text-sm">{detail.application.number} · {detail.application.vacancyTitle}</span>
            {detail.application.outcome && <Badge variant="muted">{detail.application.outcome}</Badge>}
          </div>
          <section aria-label="Pipeline stages" className="space-y-2">
            <h3 className="text-sm font-semibold">Application stages</h3>
            <ol className="flex flex-wrap gap-2">{detail.stages.map(item => <li key={item.stageId}>
              <Badge variant={item.stageId === detail.application.stageId ? "info" : "outline"}>{item.position}. {item.name}</Badge>
            </li>)}</ol>
          </section>
          {canManage && detail.application.recruiterId !== null && <span className="text-sm">Assigned recruiter: {detail.application.recruiterName ?? "Unavailable"}</span>}
          {canManageCompany && <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-56 flex-1"><FilterSelect id="application-recruiter" label="Recruiter assignment"
              value={assignedRecruiterId} options={options?.recruiters ?? []} change={value => setRecruiterId(value)} /></div>
            <Button type="button" variant="outline" disabled={busy || assignedRecruiterId === (detail.application.recruiterId ?? "")}
              onClick={() => void act(() => api.assign(id, assignedRecruiterId || null, detail.application.rowVersion))}>Assign</Button>
          </div>}
          {detail.application.stage === "Screening" && canManage && <section className="space-y-3 rounded-lg border border-border p-3">
            <h3 className="text-base font-semibold">Screening review</h3>
            {detail.screening.questions.map(question => <FormField key={question.id} label={question.prompt} htmlFor={`answer-${question.id}`} required={question.required}>
              <Textarea id={`answer-${question.id}`} className="min-h-16"
                value={answers[question.id] ?? ""} onChange={event => setAnswers({ ...answers, [question.id]: event.target.value })} />
            </FormField>)}
            {detail.screening.criteria.length > 0 && <div className="text-sm">
              <p className="font-medium">Job-related criteria</p><ul className="list-disc pl-5">
                {detail.screening.criteria.map((criterion, index) => <li key={`${index}:${criterion}`}>{criterion}</li>)}
              </ul>
            </div>}
            <FormField label="Recommendation" htmlFor="screening-recommendation">
              <Select id="screening-recommendation" value={recommendation} onChange={event => setRecommendation(event.target.value)}>
                <option value="Qualified">Qualified</option><option value="NeedsReview">Needs review</option><option value="DoesNotMeet">Does not meet</option>
              </Select>
            </FormField>
            <FormField label="Evidence and rationale" htmlFor="screening-note" required>
              <Input id="screening-note" maxLength={1800} value={screeningNote} onChange={event => setScreeningNote(event.target.value)} />
            </FormField>
            <Button type="button" disabled={busy || !screeningNote.trim()}
              onClick={() => void act(() => api.review(id, {
                recommendation, answers: detail.screening.questions.map(question => ({ questionId: question.id, answer: answers[question.id] ?? null })),
                note: screeningNote, rowVersion: detail.application.rowVersion,
              }))}>Save screening review</Button>
          </section>}
          {canManage && detail.application.nextStageId && <Button type="button" disabled={busy}
            onClick={() => void act(() => api.transition(id, { stageId: detail.application.nextStageId, rowVersion: detail.application.rowVersion }))}>
            Advance to {detail.application.nextStage}
          </Button>}
          {canManage && detail.application.outcome === null && <section className="space-y-3 rounded-lg border border-border p-3">
            <h3 className="text-base font-semibold">Close application</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Outcome" htmlFor="application-outcome"><Select id="application-outcome" value={outcome}
                onChange={event => { setOutcome(event.target.value as "Rejected" | "Withdrawn"); setReasonId("") }}>
                <option value="Rejected">Reject</option><option value="Withdrawn">Withdraw</option>
              </Select></FormField>
              <FilterSelect id="application-reason" label="Reason"
                value={reasonId} options={outcome === "Rejected" ? options?.rejectionReasons ?? [] : options?.withdrawalReasons ?? []}
                change={setReasonId} optional={false} />
            </div>
            <FormField label="Note (optional)" htmlFor="application-close-note"><Input id="application-close-note" maxLength={1800} value={note} onChange={event => setNote(event.target.value)} /></FormField>
            <Button type="button" variant="destructive" disabled={busy || !reasonId}
              onClick={() => void act(() => api.transition(id, { outcome, reasonId, note, rowVersion: detail.application.rowVersion }))}>
              Close application
            </Button>
          </section>}
          <section className="space-y-2">
            <h3 className="text-base font-semibold">Activity history</h3>
            {detail.activity.length ? <ol className="space-y-2">{detail.activity.map(event => <li key={event.id} className="rounded border border-border p-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{event.action}</span>
                <time dateTime={event.occurredAtUtc}>{new Date(event.occurredAtUtc).toLocaleString()}</time></div>
              {event.note && <p className="text-muted-foreground">{event.note}</p>}
            </li>)}</ol> : <p className="text-sm text-muted-foreground">No activity recorded.</p>}
          </section>
          {error && <Alert variant="destructive">{error}</Alert>}
        </div>}
  </Dialog>
}
