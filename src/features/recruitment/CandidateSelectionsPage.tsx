import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Award, ClipboardList } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyIds, useWriteCompanyId, useCompanyGeneration } from "@/services/company-context"
import { candidateSelectionApi as api, type SelectionComparison, type SelectionDetail, type SelectionInput, type SelectionOptions, type SelectionRecommendation, type SelectionRole } from "./selection-api"

const recommendations: [SelectionRecommendation, string][] = [
  [1, "Recommend"], [2, "Do not recommend"], [3, "Needs discussion"],
]

export default function CandidateSelectionsPage() {
  const companies = useCompanyIds()
  const companyId = companies.length === 1 ? companies[0] : null
  const generation = useCompanyGeneration()
  const writeCompanyId = useWriteCompanyId()
  const canManage = usePermission("recruitment.selections.manage")

  return <div className="space-y-6">
    <PageHeader title="Final Candidate Selection" />
    {companyId ? <Workspace key={`${companyId}:${generation}`} companyId={companyId}
      canManage={canManage && companyId === writeCompanyId} />
      : <Alert>Select one company to compare candidates.</Alert>}
  </div>
}

function Workspace({ companyId, canManage }: { companyId: string; canManage: boolean }) {
  const client = useQueryClient()
  const [vacancyId, setVacancyId] = useState("")
  const [candidate, setCandidate] = useState<SelectionComparison | null>(null)
  const [detailId, setDetailId] = useState("")
  const options = useQuery({
    queryKey: ["recruitment-selections", companyId, "options"],
    queryFn: ({ signal }) => api.options(companyId, signal),
  })
  const vacancy = options.data?.vacancies.find(item => item.id === vacancyId)
  const comparison = useQuery({
    queryKey: ["recruitment-selections", companyId, "compare", vacancyId],
    enabled: Boolean(vacancyId),
    queryFn: ({ signal }) => api.compare(companyId, vacancyId, signal),
  })
  const selections = useQuery({
    queryKey: ["recruitment-selections", companyId, "list", vacancyId],
    enabled: Boolean(vacancyId),
    queryFn: ({ signal }) => api.list(companyId, vacancyId, signal),
  })
  const detail = useQuery({
    queryKey: ["recruitment-selections", companyId, "detail", detailId],
    enabled: Boolean(detailId),
    queryFn: ({ signal }) => api.get(companyId, detailId, signal),
  })

  async function refresh() {
    await client.invalidateQueries({ queryKey: ["recruitment-selections", companyId] })
  }

  async function save(input: SelectionInput) {
    const result = await api.save(companyId, input)
    await refresh()
    return result
  }

  async function submit(item: SelectionDetail) {
    const result = await api.submit(companyId, item.selection.id, item.selection.rowVersion)
    await refresh()
    return result
  }

  return <>
    <section className="space-y-4 rounded-lg border p-4">
      <FormField label="Vacancy" htmlFor="selection-vacancy">
        <SearchableSelect id="selection-vacancy" value={vacancyId}
          onValueChange={nextValue => {
          setVacancyId(nextValue)
          setCandidate(null)
        }}
          placeholder="Select a vacancy"
          options={options.data?.vacancies.map(item => ({ value: item.id, label: `${item.number} · ${item.title} (${item.remaining} headcount remaining)` }))} />
      </FormField>
      {vacancy && <p className="text-sm text-muted-foreground">
        Approved headcount {vacancy.headcount}; {vacancy.remaining} unreserved.
        {vacancy.compensationMin !== null && vacancy.compensationMax !== null
          ? ` Approved compensation range: ${vacancy.currency} ${vacancy.compensationMin}–${vacancy.compensationMax}.` : ""}
      </p>}
      {options.isPending ? <LoadingState className="p-0">Loading vacancies…</LoadingState>
        : options.error ? <ErrorState className="p-4" message={options.error.message} onRetry={() => void options.refetch()} />
          : options.data?.vacancies.length === 0 ? <EmptyState icon={<Award />} title="No open vacancies" />
            : null}
    </section>

    {vacancyId && <section className="space-y-3">
      <h2 className="text-lg font-semibold">Candidate comparison</h2>
      {comparison.isPending ? <LoadingState className="p-0">Loading candidate evidence…</LoadingState>
        : comparison.error ? <ErrorState className="p-4" message={comparison.error.message} onRetry={() => void comparison.refetch()} />
          : comparison.data?.length === 0 ? <EmptyState icon={<ClipboardList />} title="No candidates ready for final selection" />
            : <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <caption className="sr-only">Compare candidates using recorded job-related screening and evaluation evidence</caption>
                <thead><tr className="border-b bg-muted/40">
                  <th scope="col" className="p-3">Candidate</th>
                  <th scope="col" className="p-3">Screening</th>
                  <th scope="col" className="p-3">Interviews</th>
                  <th scope="col" className="p-3">Assessments</th>
                  <th scope="col" className="p-3">Verification</th>
                  <th scope="col" className="p-3">Recommendation</th>
                </tr></thead>
                <tbody>{comparison.data?.map(item => <tr key={item.applicationId} className="border-b last:border-0">
                  <td className="p-3">
                    <div className="font-medium">{item.candidateName}</div>
                    <div className="text-xs text-muted-foreground">{item.applicationNumber} · {item.stage}</div>
                  </td>
                  <td className="p-3">{item.screeningRecommendation ?? "Not reviewed"}</td>
                  <td className="p-3">
                    <div>{item.interviewCount} interview(s)</div>
                    {options.data?.canReadInterviewEvaluations && <div className="text-xs text-muted-foreground">
                      {item.interviewRecommendations.join(", ") || "No submitted evaluations"}
                      {item.averageInterviewRating !== null ? ` · avg ${item.averageInterviewRating.toFixed(1)}/5` : ""}
                    </div>}
                  </td>
                  <td className="p-3">
                    <div>{item.completedAssessmentCount}/{item.assessmentCount} complete</div>
                    {options.data?.canReadAssessmentResults && item.passedAssessmentCount !== null &&
                      <div className="text-xs text-muted-foreground">
                        {item.passedAssessmentCount} passed{item.averageAssessmentScore !== null
                          ? ` · avg ${item.averageAssessmentScore.toFixed(1)}` : ""}
                      </div>}
                  </td>
                  <td className="p-3">
                    <div>{item.completedVerificationCount}/{item.verificationCount} complete</div>
                    {options.data?.canReadVerificationFindings && item.concernVerificationCount !== null &&
                      <div className="text-xs text-muted-foreground">{item.concernVerificationCount} concern(s)</div>}
                  </td>
                  <td className="p-3">
                    {item.existingSelection
                      ? <div>{item.existingSelection.role === 1 ? "Primary" : "Alternate"} · {item.existingSelection.status}</div>
                      : <span className="text-muted-foreground">No recommendation</span>}
                    {canManage && <Button className="mt-2" size="sm" variant="outline" type="button"
                      onClick={() => setCandidate(item)}>{item.existingSelection ? "Edit recommendation" : "Recommend"}</Button>}
                  </td>
                </tr>)}</tbody>
              </table>
            </div>}
    </section>}

    {vacancyId && <section className="space-y-3">
      <h2 className="text-lg font-semibold">Selection and approval tracking</h2>
      {selections.isPending ? <LoadingState className="p-0">Loading recommendations…</LoadingState>
        : selections.error ? <ErrorState className="p-4" message={selections.error.message} onRetry={() => void selections.refetch()} />
          : selections.data?.length === 0 ? <p className="text-sm text-muted-foreground">No recommendations have been saved.</p>
            : <div className="divide-y rounded-lg border">
              {selections.data?.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div>
                  <div className="font-medium">{item.candidateName} · {item.role === 1 ? "Primary" : "Alternate"}</div>
                  <div className="text-sm text-muted-foreground">{item.status}
                    {item.approvalRequestId ? ` · Approval ${item.approvalRequestId}` : ""}
                  </div>
                  {item.lastApprovalError && <p className="text-sm text-destructive">{item.lastApprovalError}</p>}
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => setDetailId(item.id)}>View details</Button>
              </div>)}
            </div>}
    </section>}

    {candidate && options.data && vacancy && <SelectionEditor
      item={candidate} options={options.data} vacancy={vacancy}
      onClose={() => setCandidate(null)} save={save} submit={submit} />}
    {detailId && detail.data && <SelectionDetails detail={detail.data} onClose={() => setDetailId("")} />}
  </>
}

function SelectionEditor({ item, options, vacancy, onClose, save, submit }: {
  item: SelectionComparison
  options: SelectionOptions
  vacancy: SelectionOptions["vacancies"][number]
  onClose: () => void
  save: (input: SelectionInput) => Promise<SelectionDetail>
  submit: (item: SelectionDetail) => Promise<SelectionDetail>
}) {
  const field = useId()
  const existing = item.existingSelection
  const [role, setRole] = useState<SelectionRole>(existing?.role ?? 1)
  const [recruiterRecommendation, setRecruiterRecommendation] = useState<SelectionRecommendation>(existing?.recruiterRecommendation ?? 1)
  const [hiringManagerRecommendation, setHiringManagerRecommendation] = useState<SelectionRecommendation>(existing?.hiringManagerRecommendation ?? 1)
  const [justification, setJustification] = useState(existing?.justification ?? "")
  const [proposedStartDate, setProposedStartDate] = useState(existing?.proposedStartDate ?? "")
  const [proposedCompensation, setProposedCompensation] = useState(existing?.proposedCompensation?.toString() ?? "")
  const [currency, setCurrency] = useState(existing?.currency ?? vacancy.currency ?? "")
  const [saved, setSaved] = useState<SelectionDetail | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function saveForm(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const result = await save({
        applicationId: item.applicationId, role, recruiterRecommendation, hiringManagerRecommendation,
        justification, proposedStartDate: proposedStartDate || null,
        proposedCompensation: proposedCompensation ? Number(proposedCompensation) : null,
        currency: proposedCompensation ? currency : null, rowVersion: saved?.selection.rowVersion ?? existing?.rowVersion ?? null,
      })
      setSaved(result)
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save the recommendation.") }
    finally { setBusy(false) }
  }

  async function submitSelection() {
    if (!saved || busy) return
    setBusy(true)
    setError("")
    try { setSaved(await submit(saved)) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to submit the final selection.") }
    finally { setBusy(false) }
  }

  return <Dialog title={`Final recommendation: ${item.candidateName}`} onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={saveForm}>
      <p className="text-sm text-muted-foreground">
        Compare recorded job-related evidence and document the human recommendation. No automatic candidate scoring is used.
        {item.requiresApproval ? " This pipeline requires centralized approval before a primary selection is finalized." : ""}
      </p>
      <fieldset disabled={busy || ["PendingApproval", "Approved"].includes(saved?.selection.status ?? existing?.status ?? "")}
        className="space-y-4">
        <FormField label="Selection role" htmlFor={`${field}-role`}>
          <Select id={`${field}-role`} value={role} onChange={event => setRole(Number(event.target.value) as SelectionRole)}>
            <option value={1}>Primary recommendation</option><option value={2}>Alternate / reserve candidate</option>
          </Select>
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Recruiter recommendation" htmlFor={`${field}-recruiter`}>
            <Select id={`${field}-recruiter`} value={recruiterRecommendation}
              onChange={event => setRecruiterRecommendation(Number(event.target.value) as SelectionRecommendation)}>
              {recommendations.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </Select>
          </FormField>
          <FormField label="Hiring manager recommendation" htmlFor={`${field}-manager`}>
            <Select id={`${field}-manager`} value={hiringManagerRecommendation}
              onChange={event => setHiringManagerRecommendation(Number(event.target.value) as SelectionRecommendation)}>
              {recommendations.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </Select>
          </FormField>
        </div>
        <FormField label="Selection justification" htmlFor={`${field}-reason`} required>
          <Textarea id={`${field}-reason`} required maxLength={3000} rows={4} value={justification}
            onChange={event => setJustification(event.target.value)} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Proposed start date" htmlFor={`${field}-start`}>
            <Input id={`${field}-start`} type="date" min={options.today} value={proposedStartDate}
              onChange={event => setProposedStartDate(event.target.value)} />
          </FormField>
          {options.canEditCompensation && <div className="grid grid-cols-2 gap-2">
            <FormField label="Proposed compensation" htmlFor={`${field}-comp`}>
              <Input id={`${field}-comp`} type="number" min={0} step="0.01" value={proposedCompensation}
                onChange={event => setProposedCompensation(event.target.value)} />
            </FormField>
            <FormField label="Currency" htmlFor={`${field}-currency`}>
              <Input id={`${field}-currency`} maxLength={3} value={currency}
                onChange={event => setCurrency(event.target.value.toUpperCase())} />
            </FormField>
          </div>}
        </div>
      </fieldset>
      {error && <Alert variant="destructive">{error}</Alert>}
      {saved?.selection.status === "PendingApproval" && <Alert>Selection submitted for centralized approval.</Alert>}
      {saved?.selection.status === "Approved" && <Alert>Candidate selected; one approved vacancy slot is reserved.</Alert>}
      {saved?.selection.status === "Alternate" && <Alert>Alternate candidate saved without reserving headcount.</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button>
        <Button type="submit" disabled={busy || ["PendingApproval", "Approved"].includes(saved?.selection.status ?? existing?.status ?? "")}>
          {busy ? "Saving…" : "Save recommendation"}
        </Button>
        {(saved?.selection.status === "Draft" || existing?.status === "Draft" || existing?.status === "Rejected") &&
          role === 1 && <Button type="button" disabled={busy || !saved} onClick={submitSelection}>
            {item.requiresApproval ? "Submit for approval" : "Finalize primary selection"}
          </Button>}
      </DialogActions>
    </form>
  </Dialog>
}

function SelectionDetails({ detail, onClose }: { detail: SelectionDetail; onClose: () => void }) {
  return <Dialog title={`Selection details: ${detail.selection.candidateName}`} onClose={onClose}>
    <div className="space-y-4">
      <p><strong>Status:</strong> {detail.selection.status} · {detail.selection.role === 1 ? "Primary" : "Alternate"}</p>
      {detail.approval && <section className="space-y-2">
        <h3 className="text-base font-semibold">Centralized approval</h3>
        <p>Request {detail.approval.request.requestId} · status {detail.approval.request.status}</p>
        {detail.approval.levels && <ol className="space-y-1">
          {detail.approval.levels.map(level => <li key={level.number}>
            Level {level.number}: {level.name} · {level.status} · {level.approvedTasks}/{level.totalTasks} approvals
          </li>)}
        </ol>}
      </section>}
      {detail.selection.lastApprovalError && <Alert variant="destructive">{detail.selection.lastApprovalError}</Alert>}
      <p className="whitespace-pre-wrap text-sm">{detail.selection.justification}</p>
      <h3 className="text-base font-semibold">Immutable selection history</h3>
      <ol className="max-h-64 space-y-3 overflow-y-auto">
        {detail.history.map((entry, index) => <li key={`${entry.occurredAtUtc}:${index}`} className="border-l-2 pl-3">
          <div className="font-medium">{entry.action} · {entry.status}</div>
          <time className="text-xs text-muted-foreground">{new Date(entry.occurredAtUtc).toLocaleString()}</time>
          <p className="whitespace-pre-wrap text-sm">{entry.justification}</p>
          {entry.note && <p className="text-sm text-muted-foreground">{entry.note}</p>}
        </li>)}
      </ol>
    </div>
  </Dialog>
}
