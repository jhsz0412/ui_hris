import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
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
import { FormField } from "@/components/ui/form-field"
import { PageHeader } from "@/components/ui/page-header"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { arrangementName, internalCareers } from "./careers-api"
import { JobContent, JobFilters } from "./CareerContent"
import { RecruitmentPages } from "./RecruitmentListControls"
import type { InternalJobOfferItem } from "./job-offers-api"

const size = 25

export default function InternalOpportunitiesPage() {
  const mine = Boolean(useMatch("/recruitment/my-applications"))
  const ids = useCompanyIds()
  const write = useWriteCompanyId()
  const company = ids.length === 1 ? ids[0] : null
  const generation = useCompanyGeneration()
  return <div className="space-y-6">
    <PageHeader title={mine ? "My Applications" : "Internal Job Opportunities"} />
    {company ? <InternalWorkspace key={`${generation}:${mine}`} company={company} mine={mine} canApply={company === write} />
      : <Alert>Select one company to view its internal job opportunities.</Alert>}
  </div>
}

function InternalWorkspace({ company, mine, canApply }: { company: string; mine: boolean; canApply: boolean }) {
  const client = useQueryClient()
  const api = internalCareers(company)
  const key = ["internal-opportunities", company]
  const [posting, setPosting] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [selectedOffer, setSelectedOffer] = useState<InternalJobOfferItem | null>(null)
  const [search, setSearch] = useState("")
  const [arrangement, setArrangement] = useState("")
  const jobs = useQuery({ queryKey: [...key, "list", search, arrangement, page], enabled: !mine,
    queryFn: ({ signal }) => api.jobs(search, arrangement, page * size, signal) })
  const applications = useQuery({ queryKey: [...key, "mine"], enabled: mine, queryFn: ({ signal }) => api.applications(signal) })
  const offers = useQuery({ queryKey: [...key, "offers"], enabled: mine, queryFn: ({ signal }) => api.offers(signal) })
  if (mine) return <>
    <DirectorySurface title="Application history">
      {applications.isPending ? <LoadingState rows={3}>Loading your applications…</LoadingState> : applications.error ? <ErrorState className="p-4" message={applications.error.message} onRetry={() => void applications.refetch()} />
        : applications.data?.length ? <DirectoryRows rows={applications.data} label="My Applications" columns={[
          { key: "title", label: "Vacancy", primary: true, cell: x => <div>{x.vacancyTitle}<div className="text-xs text-muted-foreground">{x.number}</div></div> },
          { key: "status", label: "Status", cell: x => x.stage },
          { key: "date", label: "Applied", cell: x => new Date(x.submittedAtUtc).toLocaleDateString() },
        ]} /> : <EmptyState icon={<Briefcase />} title="No internal applications" />}
    </DirectorySurface>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Job offers</h2>
      {offers.isPending ? <LoadingState className="p-0">Loading job offers…</LoadingState> : offers.error ? <ErrorState className="p-4" message={offers.error.message} onRetry={() => void offers.refetch()} />
        : offers.data?.length ? <div className="divide-y rounded-lg border">
          {offers.data.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
            <div><p className="font-medium">{item.offer.vacancyTitle}</p>
              <p className="text-sm text-muted-foreground">{item.offer.number} · {item.offer.status} · Respond by {item.offer.validThrough}</p></div>
            <Button type="button" variant="outline" onClick={() => setSelectedOffer(item)}>
              {item.offer.status === "Issued" ? "Review and respond" : "View offer"}
            </Button>
          </div>)}
        </div> : <EmptyState icon={<Briefcase />} title="No job offers" />}
    </section>
    {selectedOffer && <InternalOfferReview item={selectedOffer} api={api}
      onClose={() => setSelectedOffer(null)} onUpdated={() => client.invalidateQueries({ queryKey: [...key, "offers"] })} />}
  </>
  return <>
    <DirectorySurface title="Open to employees" toolbar={<JobFilters search={search} arrangement={arrangement}
      setSearch={value => { setSearch(value); setPage(0) }} setArrangement={value => { setArrangement(value); setPage(0) }} />}>
      {jobs.isPending ? <LoadingState rows={3}>Loading opportunities…</LoadingState> : jobs.error ? <ErrorState className="p-4" message={jobs.error.message} onRetry={() => void jobs.refetch()} />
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

function InternalOfferReview({ item, api, onClose, onUpdated }: {
  item: InternalJobOfferItem; api: ReturnType<typeof internalCareers>
  onClose: () => void; onUpdated: () => Promise<unknown>
}) {
  const [reasonId, setReasonId] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const offer = item.offer
  async function respond(accept: boolean) {
    setBusy(true); setError("")
    try { await api.respondToOffer(item.id, accept, accept ? null : reasonId); await onUpdated(); onClose() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to submit your offer response.") }
    finally { setBusy(false) }
  }
  return <Dialog title={`Job offer · ${offer.number}`} onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-4">
      <p>{offer.vacancyTitle} · {offer.status}</p>
      <p><strong>Proposed start date:</strong> {offer.proposedStartDate}</p>
      <p><strong>Compensation:</strong> {offer.currency} {offer.compensation.toLocaleString()}</p>
      {offer.benefitsSummary && <section><h2 className="text-base font-medium">Benefits</h2><p className="whitespace-pre-wrap">{offer.benefitsSummary}</p></section>}
      <section><h2 className="text-base font-medium">Terms and conditions</h2><p className="whitespace-pre-wrap">{offer.terms}</p></section>
      <p className="text-sm">Respond by {offer.validThrough}.</p>
      {error && <Alert variant="destructive">{error}</Alert>}
      {offer.status === "Issued" && <>
        <Button type="button" disabled={busy} onClick={() => void respond(true)}>Accept offer</Button>
        <FormField label="Decline reason" htmlFor={`internal-offer-reason-${item.id}`}>
          <SearchableSelect id={`internal-offer-reason-${item.id}`} value={reasonId} onValueChange={setReasonId}
            placeholder="Search decline reasons" options={offer.declineReasons.map(reason => ({ value: reason.id, label: reason.name }))} />
        </FormField>
        <Button type="button" variant="outline" disabled={busy || !reasonId} onClick={() => void respond(false)}>Decline offer</Button>
      </>}
    </div>
  </Dialog>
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
    {job.isPending ? <LoadingState className="p-0">Loading opportunity…</LoadingState> : job.error ? <ErrorState className="p-4" message={job.error.message} onRetry={() => void job.refetch()} /> : job.data && <div className="space-y-4">
      <JobContent opening={job.data} />
      {received ? <Alert>Application received. Reference {received}.</Alert> : canApply && <>
        {options.isPending ? <LoadingState className="p-0">Loading your application options…</LoadingState> : options.error ? <ErrorState className="p-4" message={options.error.message} onRetry={() => void options.refetch()} /> : options.data && <form onSubmit={apply} className="space-y-3">
          <p className="text-sm">Applying as {options.data.employeeName}</p>
          {options.data.documents.length > 0 && <fieldset className="space-y-2" disabled={busy}>
            <legend className="text-sm font-medium">Link existing verified documents (optional)</legend>
            {options.data.documents.map(document => <label key={document.id} className="flex items-center gap-2 text-sm">
              <Checkbox checked={chosen.includes(document.id)} disabled={chosen.length >= 10 && !chosen.includes(document.id)}
                onChange={event => setChosen(event.target.checked ? [...chosen, document.id] : chosen.filter(id => id !== document.id))} /> {document.name}
            </label>)}
          </fieldset>}
          <section className="space-y-1 text-sm"><h2 className="text-base font-medium">Privacy notice</h2><p className="whitespace-pre-wrap">{job.data.privacyNotice}</p></section>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={consent} onChange={event => setConsent(event.target.checked)} /> I consent to processing for this application.</label>
          <Button type="submit" disabled={!consent || busy}>Submit application</Button>
        </form>}
      </>}
      {error && <Alert variant="destructive">{error}</Alert>}
    </div>}
  </Dialog>
}
