import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useMatch } from "react-router-dom"
import { Briefcase } from "lucide-react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { arrangementName, internalCareers } from "./careers-api"
import { JobContent, JobFilters } from "./CareerContent"
import { RecruitmentPages } from "./RecruitmentListControls"

const size = 25

export default function InternalOpportunitiesPage() {
  const mine = Boolean(useMatch("/recruitment/my-applications"))
  const ids = useCompanyIds()
  const write = useWriteCompanyId()
  const company = ids.length === 1 ? ids[0] : null
  const generation = useCompanyGeneration()
  return <div className="space-y-5">
    <PageHeader title={mine ? "My Applications" : "Internal Job Opportunities"} />
    {company ? <InternalWorkspace key={`${generation}:${mine}`} company={company} mine={mine} canApply={company === write} />
      : <Alert>Select one company to view its internal job opportunities.</Alert>}
  </div>
}

function InternalWorkspace({ company, mine, canApply }: { company: string; mine: boolean; canApply: boolean }) {
  const api = internalCareers(company)
  const key = ["internal-opportunities", company]
  const [posting, setPosting] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState("")
  const [arrangement, setArrangement] = useState("")
  const jobs = useQuery({ queryKey: [...key, "list", search, arrangement, page], enabled: !mine,
    queryFn: ({ signal }) => api.jobs(search, arrangement, page * size, signal) })
  const applications = useQuery({ queryKey: [...key, "mine"], enabled: mine, queryFn: ({ signal }) => api.applications(signal) })
  if (mine) return <DirectorySurface title="Application history">
    {applications.isPending ? <p className="p-4" role="status">Loading your applications…</p> : applications.error ? <Alert variant="destructive">{applications.error.message}</Alert>
      : applications.data?.length ? <DirectoryRows rows={applications.data} label="My Applications" columns={[
        { key: "title", label: "Vacancy", primary: true, cell: x => <div>{x.vacancyTitle}<div className="text-xs text-muted-foreground">{x.number}</div></div> },
        { key: "status", label: "Status", cell: x => x.stage },
        { key: "date", label: "Applied", cell: x => new Date(x.submittedAtUtc).toLocaleDateString() },
      ]} /> : <EmptyState icon={<Briefcase />} title="No internal applications" />}
  </DirectorySurface>
  return <>
    <DirectorySurface title="Open to employees" toolbar={<JobFilters search={search} arrangement={arrangement}
      setSearch={value => { setSearch(value); setPage(0) }} setArrangement={value => { setArrangement(value); setPage(0) }} />}>
      {jobs.isPending ? <p className="p-4" role="status">Loading opportunities…</p> : jobs.error ? <Alert variant="destructive">{jobs.error.message}</Alert>
        : jobs.data?.jobs.length ? <DirectoryRows rows={jobs.data.jobs.map(x => ({ ...x, id: x.postingId }))} label="Internal opportunities" columns={[
          { key: "title", label: "Vacancy", primary: true, cell: x => <Button variant="link" type="button" onClick={() => setPosting(x.postingId)}>{x.title}</Button> },
          { key: "arrangement", label: "Work arrangement", cell: x => arrangementName(x.workArrangement) },
          { key: "deadline", label: "Closes", cell: x => x.closesOn },
        ]} /> : <EmptyState icon={<Briefcase />} title="No open opportunities" />}
      <RecruitmentPages page={page} size={size} canAdvance={jobs.data?.jobs.length === size} onChange={setPage} />
    </DirectorySurface>
    {posting && <InternalApplication key={posting} company={company} posting={posting} canApply={canApply} onClose={() => setPosting(null)} />}
  </>
}

function InternalApplication({ company, posting, canApply, onClose }: { company: string; posting: string; canApply: boolean; onClose: () => void }) {
  const api = internalCareers(company)
  const client = useQueryClient()
  const key = ["internal-opportunities", company]
  const job = useQuery({ queryKey: [...key, posting], queryFn: ({ signal }) => api.get(posting, signal) })
  const options = useQuery({ queryKey: [...key, "options"], enabled: canApply, queryFn: ({ signal }) => api.options(signal) })
  const [consent, setConsent] = useState(false)
  const [chosen, setChosen] = useState<string[]>([])
  const [submissionKey] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [received, setReceived] = useState<string | null>(null)

  async function apply(event: FormEvent) {
    event.preventDefault()
    if (!job.data || !canApply || !consent || busy) return
    setBusy(true)
    setError("")
    try {
      const result = await api.apply(posting, { submissionKey, privacyVersion: job.data.privacyVersion, consent, employeeDocumentIds: chosen })
      setReceived(result.number)
      await client.invalidateQueries({ queryKey: key })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to submit the application.") }
    finally { setBusy(false) }
  }

  return <Dialog title={job.data?.job.title ?? "Internal opportunity"} onClose={() => { if (!busy) onClose() }}>
    {job.isPending ? <p role="status">Loading opportunity…</p> : job.error ? <Alert variant="destructive">{job.error.message}</Alert> : job.data && <div className="space-y-4">
      <JobContent opening={job.data} />
      {received ? <Alert>Application received. Reference {received}.</Alert> : canApply && <>
        {options.isPending ? <p role="status">Loading your application options…</p> : options.error ? <Alert variant="destructive">{options.error.message}</Alert> : options.data && <form onSubmit={apply} className="space-y-3">
          <p className="text-sm">Applying as {options.data.employeeName}</p>
          {options.data.documents.length > 0 && <fieldset className="space-y-2" disabled={busy}>
            <legend className="text-sm font-medium">Link existing verified documents (optional)</legend>
            {options.data.documents.map(document => <label key={document.id} className="flex items-center gap-2 text-sm">
              <Checkbox checked={chosen.includes(document.id)} disabled={chosen.length >= 10 && !chosen.includes(document.id)}
                onChange={event => setChosen(event.target.checked ? [...chosen, document.id] : chosen.filter(id => id !== document.id))} /> {document.name}
            </label>)}
          </fieldset>}
          <section className="space-y-1 text-sm"><h2 className="font-medium">Privacy notice</h2><p className="whitespace-pre-wrap">{job.data.privacyNotice}</p></section>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={consent} onChange={event => setConsent(event.target.checked)} /> I consent to processing for this application.</label>
          <Button type="submit" disabled={!consent || busy}>Submit application</Button>
        </form>}
      </>}
      {error && <Alert variant="destructive">{error}</Alert>}
    </div>}
  </Dialog>
}
