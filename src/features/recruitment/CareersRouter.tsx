import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useEffect, useId, useState, type FormEvent } from "react"
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Briefcase } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { arrangementName, publicCareers, type CareerStatus, type Confirmation } from "./careers-api"
import { JobContent, JobFilters } from "./CareerContent"
import { RecruitmentPages } from "./RecruitmentListControls"
import { jobOffersApi, type CandidateOfferView } from "./job-offers-api"

const size = 25
const pathFor = (company: string) => `/careers/${encodeURIComponent(company)}`

export default function CareersRouter() {
  return <main className="min-h-screen bg-background text-foreground">
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <nav aria-label="Careers" className="text-sm"><Link className="font-medium underline" to="/careers">Careers</Link></nav>
      <Routes>
        <Route index element={<CompanySearch />} />
        <Route path=":company" element={<PublicJobs />} />
        <Route path=":company/jobs/:posting" element={<PublicJob />} />
        <Route path=":company/jobs/:posting/apply" element={<PublicApply />} />
        <Route path=":company/tracking" element={<Tracking />} />
        <Route path=":company/offer" element={<CandidateOffer />} />
      </Routes>
    </div>
  </main>
}

function CompanySearch() {
  const navigate = useNavigate()
  const [code, setCode] = useState("")
  return <>
    <PageHeader title="Careers" />
    <form className="flex max-w-md flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); if (code.trim()) navigate(pathFor(code.trim())) }}>
      <FormField label="Company code" htmlFor="careers-company" required><Input id="careers-company" value={code} required maxLength={30}
        onChange={event => setCode(event.target.value)} /></FormField>
      <Button type="submit">Find jobs</Button>
    </form>
  </>
}

function PublicJobs() {
  const { company = "" } = useParams()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState("")
  const [arrangement, setArrangement] = useState("")
  const jobs = useQuery({ queryKey: ["public-careers", company, search, arrangement, page],
    queryFn: ({ signal }) => publicCareers(company).jobs(search, arrangement, page * size, signal) })
  return <>
    <PageHeader title={jobs.data?.company ? `${jobs.data.company} careers` : "Open jobs"}
      actions={<div className="flex gap-4">
        <Link className="text-sm underline" to={`${pathFor(company)}/tracking`}>Track application</Link>
        <Link className="text-sm underline" to={`${pathFor(company)}/offer`}>Review job offer</Link>
      </div>} />
    <JobFilters search={search} arrangement={arrangement} setSearch={value => { setSearch(value); setPage(0) }}
      setArrangement={value => { setArrangement(value); setPage(0) }} />
    {jobs.isPending ? <LoadingState className="p-0">Loading jobs…</LoadingState> : jobs.error ? <ErrorState className="p-4" message={jobs.error.message} onRetry={() => void jobs.refetch()} />
      : jobs.data?.jobs.length ? <ul className="divide-y rounded-xl border bg-card">{jobs.data.jobs.map(job =>
        <li className="space-y-2 p-4" key={job.postingId}>
          <Link className="font-medium underline" to={`${pathFor(company)}/jobs/${job.postingId}`}>{job.title}</Link>
          <p className="text-sm text-muted-foreground">{arrangementName(job.workArrangement)} · Closes {job.closesOn}</p>
          <p className="line-clamp-2 text-sm">{job.summary}</p>
        </li>)}</ul> : <EmptyState icon={<Briefcase />} title="No open jobs match your search" />}
    <RecruitmentPages page={page} size={size} onChange={setPage} canAdvance={jobs.data?.jobs.length === size} />
  </>
}

function usePublicOpening(company: string, posting: string) {
  return useQuery({ queryKey: ["public-careers", company, "job", posting], retry: false,
    queryFn: ({ signal }) => publicCareers(company).get(posting, signal) })
}

function PublicJob() {
  const { company = "", posting = "" } = useParams()
  const job = usePublicOpening(company, posting)
  return <>
    <Link className="text-sm underline" to={pathFor(company)}>Back to open jobs</Link>
    {job.isPending ? <LoadingState className="p-0">Loading job…</LoadingState> : job.error ? <ErrorState className="p-4" message={job.error.message} onRetry={() => void job.refetch()} /> : job.data && <>
      <PageHeader title={job.data.job.title} />
      <JobContent opening={job.data} />
      {job.data.applicationsEnabled ? <Link className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        to={`${pathFor(company)}/jobs/${posting}/apply`}>Apply for this job</Link> : <Alert>Online applications are currently unavailable.</Alert>}
    </>}
  </>
}

function PublicApply() {
  const { company = "", posting = "" } = useParams()
  const api = publicCareers(company)
  const job = usePublicOpening(company, posting)
  const field = useId()
  const [verification] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("verify") ?? "")
  const [submitKey] = useState(() => crypto.randomUUID())
  const [email, setEmail] = useState("")
  const [sent, setSent] = useState(false)
  const [firstName, setFirst] = useState("")
  const [lastName, setLast] = useState("")
  const [phone, setPhone] = useState("")
  const [earlierCode, setEarlierCode] = useState("")
  const [consent, setConsent] = useState(false)
  const [result, setResult] = useState<Confirmation | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [resume, setResume] = useState<File | null>(null)
  const [uploaded, setUploaded] = useState(false)
  const contact = useQuery({ queryKey: ["public-careers", company, "contact", posting, submitKey], retry: false,
    enabled: Boolean(verification), queryFn: ({ signal }) => api.contact(posting, verification, signal), gcTime: 0, refetchOnWindowFocus: false })
  useEffect(() => {
    if (verification && window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
  }, [verification])

  async function act(event: FormEvent, action: () => Promise<void>) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try { await action() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to complete this action.") }
    finally { setBusy(false) }
  }

  return <>
    <Link className="text-sm underline" to={`${pathFor(company)}/jobs/${posting}`}>Back to job details</Link>
    <PageHeader title={job.data ? `Apply for ${job.data.job.title}` : "Apply for a job"} />
    {job.error && <Alert variant="destructive">{job.error.message}</Alert>}
    {result ? <section className="space-y-4 rounded-xl border p-4">
      <h2 className="text-base font-medium">Submission received</h2><p>Reference {result.reference}</p>
      <FormField label="Private tracking code" htmlFor={`${field}-access`}><Input id={`${field}-access`} value={result.accessCode} readOnly autoComplete="off" /></FormField>
      <p className="text-sm">Keep a private copy. This code expires {new Date(result.accessExpiresAtUtc).toLocaleDateString()}.</p>
      {!uploaded ? <form className="flex flex-wrap items-end gap-3" onSubmit={event => void act(event, async () => {
        if (!resume) return
        await api.upload(result.accessCode, resume)
        setUploaded(true)
      })}>
        <FormField label="Resume (optional)" htmlFor={`${field}-resume`}><Input id={`${field}-resume`} type="file" accept=".pdf,.png,.jpg,.jpeg,.docx"
          onChange={event => setResume(event.target.files?.[0] ?? null)} disabled={busy} /></FormField>
        <Button type="submit" disabled={!resume || busy}>Attach resume</Button>
      </form> : <Alert>Resume received.</Alert>}
    </section> : job.isPending ? <LoadingState className="p-0">Loading application…</LoadingState>
      : job.data && !job.data.applicationsEnabled ? <Alert>Online applications are currently unavailable.</Alert>
      : job.data && !verification ? <form className="max-w-lg space-y-3" onSubmit={event => void act(event, async () => { await api.verify(posting, email); setSent(true) })}>
        <FormField label="Email address" htmlFor={`${field}-email`} required><Input id={`${field}-email`} type="email" autoComplete="email"
          required value={email} onChange={event => setEmail(event.target.value)} /></FormField>
        <Button type="submit" disabled={busy}>{sent ? "Request another verification link" : "Request verification link"}</Button>
        {sent && <Alert>Check your inbox for a verification link. Wait two minutes before requesting another.</Alert>}
      </form> : job.data && verification && contact.isPending ? <LoadingState className="p-0">Checking your verification link…</LoadingState>
        : contact.error ? <Alert variant="destructive">This verification link is unavailable. Return to the posting to request a new link.</Alert>
        : job.data && contact.data && <form className="max-w-xl space-y-4" onSubmit={event => void act(event, async () => {
          if (!job.data) return
          setResult(await api.apply(posting, { verificationCode: verification, earlierAccessCode: earlierCode.trim() || undefined,
            submissionKey: submitKey, firstName, lastName, phone: phone || undefined, privacyVersion: job.data.privacyVersion, consent }))
        })}>
          <p className="text-sm">Verified email: {contact.data.email}</p>
          {!earlierCode.trim() && <><div className="grid gap-3 sm:grid-cols-2">
            <FormField label="First name" htmlFor={`${field}-first`} required><Input id={`${field}-first`} autoComplete="given-name" value={firstName}
              maxLength={100} required onChange={event => setFirst(event.target.value)} /></FormField>
            <FormField label="Last name" htmlFor={`${field}-last`} required><Input id={`${field}-last`} autoComplete="family-name" value={lastName}
              maxLength={100} required onChange={event => setLast(event.target.value)} /></FormField>
          </div>
          <FormField label="Phone" htmlFor={`${field}-phone`}><Input id={`${field}-phone`} type="tel" autoComplete="tel" value={phone}
            maxLength={40} onChange={event => setPhone(event.target.value)} /></FormField></>}
          <details className="space-y-2"><summary className="cursor-pointer text-sm">Use an existing candidate profile</summary>
            <FormField label="Earlier application tracking code" htmlFor={`${field}-earlier`}>
              <Input id={`${field}-earlier`} type="password" autoComplete="off" value={earlierCode} maxLength={64} onChange={event => setEarlierCode(event.target.value)} />
            </FormField>
          </details>
          <section className="space-y-1 text-sm"><h2 className="text-base font-medium">Privacy notice</h2><p className="whitespace-pre-wrap">{job.data.privacyNotice}</p></section>
          <label className="flex items-center gap-2 text-sm"><Checkbox required checked={consent} onChange={event => setConsent(event.target.checked)} /> I consent to processing for this application.</label>
          <Button type="submit" disabled={busy || !consent}>Submit application</Button>
        </form>}
    {error && <Alert variant="destructive">{error}</Alert>}
  </>
}

function Tracking() {
  const { company = "" } = useParams()
  const api = publicCareers(company)
  const [code, setCode] = useState("")
  const [status, setStatus] = useState<CareerStatus | null>(null)
  const [revoked, setRevoked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function action(revoke: boolean) {
    setBusy(true)
    setStatus(null)
    setRevoked(false)
    setError("")
    try {
      if (revoke) { await api.revoke(code.trim()); setCode(""); setRevoked(true) }
      else setStatus(await api.track(code.trim()))
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to read this tracking code.") }
    finally { setBusy(false) }
  }

  return <>
    <Link className="text-sm underline" to={pathFor(company)}>Back to open jobs</Link>
    <PageHeader title="Track application" />
    <form className="max-w-lg space-y-3" onSubmit={event => { event.preventDefault(); void action(false) }}>
      <FormField label="Private tracking code" htmlFor="careers-tracking" required><Input id="careers-tracking" type="password" autoComplete="off"
        value={code} maxLength={64} required onChange={event => { setCode(event.target.value); setStatus(null) }} /></FormField>
      <Button type="submit" disabled={busy}>Check status</Button>
    </form>
    {status && <div className="space-y-2 rounded-xl border p-4"><p>{status.reference} · {status.status}</p>
      <p className="text-sm">Received {new Date(status.receivedAtUtc).toLocaleDateString()}</p>
      <Button variant="outline" type="button" disabled={busy} onClick={() => void action(true)}>Disable this tracking code</Button></div>}
    {revoked && <Alert>Tracking code disabled.</Alert>}
    {error && <Alert variant="destructive">{error}</Alert>}
  </>
}

function CandidateOffer() {
  const { company = "" } = useParams()
  const field = useId()
  const [initialCode] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("access") ?? "")
  const [code, setCode] = useState(initialCode)
  const [offer, setOffer] = useState<CandidateOfferView | null>(null)
  const [declineReasonId, setDeclineReasonId] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [document, setDocument] = useState<File | null>(null)
  const loadingCode = Boolean(initialCode && !offer && !error)

  async function act(action: () => Promise<void>) {
    setBusy(true); setError(""); setMessage("")
    try { await action() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to access this offer.") }
    finally { setBusy(false) }
  }

  useEffect(() => {
    if (!initialCode) return
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
    void jobOffersApi.candidateOffer(company, initialCode).then(setOffer)
      .catch(cause => setError(cause instanceof Error ? cause.message : "Unable to access this offer."))
  }, [company, initialCode])

  return <>
    <Link className="text-sm underline" to={pathFor(company)}>Back to open jobs</Link>
    <PageHeader title="Review a job offer" description="Use the private application tracking code associated with your application." />
    {!offer ? <form className="max-w-lg space-y-3" onSubmit={event => {
      event.preventDefault()
      void act(async () => setOffer(await jobOffersApi.candidateOffer(company, code.trim())))
    }}>
      <FormField label="Private tracking code" htmlFor="careers-offer-code" required>
        <Input id="careers-offer-code" type="password" autoComplete="off" maxLength={64} required
          value={code} onChange={event => setCode(event.target.value)} />
      </FormField>
      <Button type="submit" disabled={busy || loadingCode}>{busy || loadingCode ? "Checking…" : "View offer"}</Button>
    </form> : <section className="max-w-2xl space-y-4 rounded-xl border bg-card p-5">
      <div><p className="text-sm text-muted-foreground">Reference {offer.reference} · {offer.number}</p>
        <h2 className="text-xl font-semibold">{offer.vacancyTitle}</h2><p>{offer.candidateName}</p></div>
      <p><strong>Proposed start date:</strong> {offer.proposedStartDate}</p>
      <p><strong>Compensation:</strong> {offer.currency} {offer.compensation.toLocaleString()}</p>
      {offer.benefitsSummary && <section><h3 className="text-base font-medium">Benefits</h3><p className="whitespace-pre-wrap">{offer.benefitsSummary}</p></section>}
      <section><h3 className="text-base font-medium">Terms and conditions</h3><p className="whitespace-pre-wrap">{offer.terms}</p></section>
      <p className="text-sm">Please respond by {offer.validThrough}. Current status: {offer.status}.</p>
      {offer.status === "Issued" && <div className="flex flex-wrap items-end gap-3">
        <Button type="button" disabled={busy} onClick={() => void act(async () => {
          const receipt = await jobOffersApi.respond(company, code.trim(), true, null)
          setMessage(`Offer ${receipt.status.toLowerCase()}.`)
          setOffer(await jobOffersApi.candidateOffer(company, code.trim()))
        })}>Accept offer</Button>
        <FormField label="Decline reason" htmlFor="offer-decline-reason">
          <SearchableSelect id="offer-decline-reason" value={declineReasonId} onValueChange={setDeclineReasonId}
            placeholder="Search decline reasons" options={offer.declineReasons.map(reason => ({ value: reason.id, label: reason.name }))} />
        </FormField>
        <Button type="button" variant="outline" disabled={busy || !declineReasonId} onClick={() => void act(async () => {
          const receipt = await jobOffersApi.respond(company, code.trim(), false, declineReasonId)
          setMessage(`Offer ${receipt.status.toLowerCase()}.`)
          setOffer(await jobOffersApi.candidateOffer(company, code.trim()))
        })}>Decline offer</Button>
      </div>}
      {offer.status === "Accepted" && <section className="space-y-3 border-t pt-4">
        <h3 className="text-base font-medium">Pre-employment documents</h3>
        <p className="text-sm text-muted-foreground">Upload a supporting document for pre-employment review. Your file will be securely attached to your recruitment application.</p>
        <FormField label="Private access code" htmlFor={`${field}-access`}>
          <Input id={`${field}-access`} value={code} readOnly autoComplete="off" />
        </FormField>
        <p className="text-xs text-muted-foreground">Keep this code to return to your offer and documents later.</p>
        <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
          event.preventDefault()
          if (!document) return
          void act(async () => {
            await jobOffersApi.uploadPreEmploymentDocument(company, code.trim(), document)
            setMessage(`${document.name} uploaded for pre-employment review.`)
            setDocument(null)
          })
        }}>
          <FormField label="Document file" htmlFor={`${field}-pre-employment-document`}>
            <Input id={`${field}-pre-employment-document`} type="file" accept=".pdf,.png,.jpg,.jpeg,.docx"
              onChange={event => setDocument(event.target.files?.[0] ?? null)} disabled={busy} />
          </FormField>
          <Button type="submit" disabled={!document || busy}>Upload document</Button>
        </form>
      </section>}
      {message && <Alert>{message}</Alert>}
      {error && <Alert variant="destructive">{error}</Alert>}
      <Button type="button" variant="outline" disabled={busy} onClick={() => { setOffer(null); setCode(""); setMessage("") }}>Use another code</Button>
    </section>}
    {error && !offer && <Alert variant="destructive">{error}</Alert>}
  </>
}
