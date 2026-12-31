import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { FileSignature, Printer } from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { jobOffersApi as api, type JobOffer, type JobOfferDetail, type JobOfferInput, type JobOfferOptions } from "./job-offers-api"

export default function JobOffersPage() {
  const companies = useCompanyIds()
  const company = companies.length === 1 ? companies[0] : null
  const generation = useCompanyGeneration()
  const writeCompany = useWriteCompanyId()
  const canManage = usePermission("recruitment.offers.manage")
  return <div className="space-y-6">
    <PageHeader title="Job Offers" description="Prepare, approve, issue, and track offers from approved final selections." />
    {company ? <Workspace key={`${company}:${generation}`} company={company}
      canManage={canManage && company === writeCompany} /> : <Alert>Select one company to manage offers.</Alert>}
  </div>
}

function Workspace({ company, canManage }: { company: string; canManage: boolean }) {
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const offerReference = params.get("offer")
  const linkedOffer = offerReference && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(offerReference) ? offerReference : null
  const [applicationId, setApplicationId] = useState("")
  const [offer, setOffer] = useState<JobOffer | null>(null)
  const options = useQuery({ queryKey: ["recruitment-offers", company, "options"],
    queryFn: ({ signal }) => api.options(company, signal) })
  const list = useQuery({ queryKey: ["recruitment-offers", company, "list"],
    queryFn: ({ signal }) => api.list(company, signal) })
  const detailId = offer?.id ?? linkedOffer
  const detail = useQuery({ queryKey: ["recruitment-offers", company, "detail", detailId],
    queryFn: ({ signal }) => api.get(company, detailId!, signal), enabled: Boolean(detailId) })
  const selection = offer ?? detail.data?.offer
  function close() {
    setOffer(null)
    if (linkedOffer) setParams(current => { current.delete("offer"); return current }, { replace: true })
  }
  async function refresh() {
    await client.invalidateQueries({ queryKey: ["recruitment-offers", company] })
  }
  return <>
    {canManage && options.data && <section className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
      <FormField label="Selected candidate" htmlFor="offer-candidate">
        <SearchableSelect id="offer-candidate" value={applicationId} onValueChange={nextValue => setApplicationId(nextValue)}
          placeholder="Select an approved primary selection"
          options={options.data.candidates.map(item => ({ value: item.applicationId, label: `${item.candidateName} · ${item.vacancyTitle}` }))} />
      </FormField>
      <Button type="button" disabled={!applicationId || !options.data.canEditCompensation}
        onClick={() => setOffer({ id: "", applicationId, candidateId: "", vacancyId: "", number: "", version: 1,
          candidateName: options.data!.candidates.find(item => item.applicationId === applicationId)?.candidateName ?? "",
          vacancyTitle: options.data!.candidates.find(item => item.applicationId === applicationId)?.vacancyTitle ?? "",
          departmentId: "", positionId: "", employmentTypeId: "", workLocationId: null,
          proposedStartDate: (options.data!.candidates.find(item => item.applicationId === applicationId)?.targetHiringDate ?? options.data!.today) >= options.data!.today
            ? options.data!.candidates.find(item => item.applicationId === applicationId)?.targetHiringDate ?? options.data!.today
            : options.data!.today,
          compensation: null, currency: null, benefitsSummary: "", terms: "", validThrough: "",
          status: "Draft", issuedAtUtc: null, respondedAtUtc: null, approvalRequestId: null,
          declineReasonId: null, lastApprovalError: null, rowVersion: "" })}>
        Prepare offer
      </Button>
      {!options.data.canEditCompensation && <p className="text-sm text-muted-foreground">Compensation management permission is required.</p>}
    </section>}
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Offers and history</h2>
      {list.isPending ? <LoadingState className="p-0">Loading offers…</LoadingState>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
          : list.data?.length ? <div className="divide-y rounded-lg border">
            {list.data.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div><div className="font-medium">{item.candidateName} · {item.vacancyTitle}</div>
                <div className="text-sm text-muted-foreground">{item.number} · v{item.version} · {item.status}
                  {item.compensation !== null && item.currency ? ` · ${item.currency} ${item.compensation.toLocaleString()}` : ""}
                  {item.approvalRequestId ? ` · Approval ${item.approvalRequestId}` : ""}
                </div>
                {item.lastApprovalError && <p className="text-sm text-destructive">{item.lastApprovalError}</p>}
              </div>
              <Button type="button" variant="outline" onClick={() => setOffer(item)}>View offer</Button>
            </div>)}
          </div> : <EmptyState icon={<FileSignature />} title="No job offers yet" />}
    </section>
    {linkedOffer && detail.error && <Alert variant="destructive">{detail.error.message}</Alert>}
    {linkedOffer && detail.isPending && <LoadingState className="p-0">Loading linked offer…</LoadingState>}
    {selection && options.data && <OfferDialog key={`${selection.id}:${selection.rowVersion}`} company={company}
      offer={selection} options={options.data} detail={selection.id ? detail.data ?? null : null}
      canManage={canManage} onClose={close} onChanged={refresh} />}
  </>
}

function OfferDialog({ company, offer, options, detail, canManage, onClose, onChanged }: {
  company: string; offer: JobOffer; options: JobOfferOptions; detail: JobOfferDetail | null
  canManage: boolean; onClose: () => void; onChanged: () => Promise<void>
}) {
  const field = useId()
  const canReadEmployees = usePermission("employees.read")
  const canManagePersonnelContracts = usePermission("personnel.contracts.manage")
  const candidate = options.candidates.find(item => item.applicationId === offer.applicationId)
  const [start, setStart] = useState(offer.proposedStartDate || candidate?.targetHiringDate || options.today)
  const [compensation, setCompensation] = useState(offer.compensation?.toString() ?? "")
  const [currency, setCurrency] = useState(offer.currency ?? "")
  const [benefits, setBenefits] = useState(offer.benefitsSummary)
  const [terms, setTerms] = useState(offer.terms)
  const [validThrough, setValidThrough] = useState(offer.validThrough)
  const [saved, setSaved] = useState<JobOfferDetail | null>(detail)
  const [amending, setAmending] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [employmentId, setEmploymentId] = useState("")
  const [identityVerified, setIdentityVerified] = useState(false)
  const [identityVerificationReason, setIdentityVerificationReason] = useState("")
  async function act(action: () => Promise<JobOfferDetail>) {
    if (busy) return
    setBusy(true); setError("")
    try { setSaved(await action()); await onChanged() }
    catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update this offer.")
      await onChanged()
    }
    finally { setBusy(false) }
  }
  function body(): JobOfferInput {
    return { applicationId: offer.applicationId, proposedStartDate: start, compensation: Number(compensation),
      currency, benefitsSummary: benefits, terms, validThrough, rowVersion: offer.rowVersion || null }
  }
  const currentDetail = saved ?? detail
  const item = currentDetail?.offer ?? offer
  const editable = canManage && (item.status === "Draft" || amending)
  const employeeDocuments = useQuery({
    queryKey: ["recruitment-offers", company, "employee-documents", item.applicationId],
    queryFn: ({ signal }) => api.employeeDocuments(company, item.applicationId, signal),
    enabled: item.status === "Accepted",
  })
  const hiringOptions = useQuery({
    queryKey: ["recruitment-offers", company, "hiring-options", item.id],
    queryFn: ({ signal }) => api.hiringOptions(company, item.id, signal),
    enabled: item.status === "Accepted" && canReadEmployees,
  })
  const personnelContractUrl = hiringOptions.data?.isComplete && hiringOptions.data.employeeId
    ? {
      pathname: "/personnel/contracts",
      state: { recruitmentContractHandoff: {
        source: "recruitment", companyId: company, employeeId: hiringOptions.data.employeeId,
        departmentId: item.departmentId, positionId: item.positionId,
        startDate: item.proposedStartDate, jobTitle: item.vacancyTitle,
        offerNumber: item.number, terms: item.terms,
      } },
    }
    : null
  async function completeHiring() {
    if (busy) return
    setBusy(true); setError("")
    try {
      await api.completeHiring(company, item, employmentId, identityVerificationReason)
      await onChanged()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to complete hiring.")
      await onChanged()
    } finally {
      setBusy(false)
    }
  }
  const [downloadingDocument, setDownloadingDocument] = useState<string | null>(null)
  async function downloadEmployeeDocument(document: NonNullable<typeof employeeDocuments.data>[number]) {
    const key = `${document.documentId}:${document.versionId}`
    setDownloadingDocument(key)
    try {
      const blob = await api.downloadEmployeeDocument(company, item.applicationId, document.documentId, document.versionId)
      const href = URL.createObjectURL(blob)
      const anchor = window.document.createElement("a")
      anchor.href = href
      anchor.download = document.name
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(href), 30_000)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to download the employee document.")
    } finally {
      setDownloadingDocument(null)
    }
  }
  return <Dialog title={`${item.id ? "Job offer" : "Prepare offer"}${item.id ? `: ${item.number}` : `: ${offer.candidateName}`}`}
    onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{offer.candidateName} · {offer.vacancyTitle}</p>
      {item.id && <p><strong>Status:</strong> {item.status} · version {item.version}</p>}
      <form className="space-y-4" onSubmit={event => {
        event.preventDefault()
        void act(async () => {
          if (amending) {
            const result = await api.amend(company, offer, body())
            setAmending(false)
            return result
          }
          return item.id ? api.save(company, body(), item) : api.save(company, body())
        })
      }}>
        <fieldset disabled={busy || !editable} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Proposed start date" htmlFor={`${field}-start`} required>
              <Input id={`${field}-start`} type="date" min={options.today} required value={start}
                onChange={event => setStart(event.target.value)} />
            </FormField>
            <FormField label="Offer valid through" htmlFor={`${field}-valid`} required>
              <Input id={`${field}-valid`} type="date" min={options.today} required value={validThrough}
                onChange={event => setValidThrough(event.target.value)} />
            </FormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Compensation" htmlFor={`${field}-comp`} required>
              <Input id={`${field}-comp`} type="number" min={0} step="0.01" required value={compensation}
                onChange={event => setCompensation(event.target.value)} />
            </FormField>
            <FormField label="Currency" htmlFor={`${field}-currency`} required>
              <Input id={`${field}-currency`} maxLength={3} required value={currency}
                onChange={event => setCurrency(event.target.value.toUpperCase())} />
            </FormField>
          </div>
          <FormField label="Benefits summary" htmlFor={`${field}-benefits`}>
            <Textarea id={`${field}-benefits`} maxLength={3000} rows={2} value={benefits}
              onChange={event => setBenefits(event.target.value)} />
          </FormField>
          <FormField label="Terms and conditions" htmlFor={`${field}-terms`} required>
            <Textarea id={`${field}-terms`} required maxLength={5000} rows={5} value={terms}
              onChange={event => setTerms(event.target.value)} />
          </FormField>
        </fieldset>
        {error && <Alert variant="destructive">{error}</Alert>}
        {item.status === "PendingApproval" && <Alert>Offer is awaiting centralized approval.</Alert>}
        {item.status === "Approved" && <Alert>Offer is approved and ready to issue.</Alert>}
        {item.status === "Issued" && <Alert>Offer has been issued. Candidate response remains open through {item.validThrough}.</Alert>}
        <DialogActions>
          {editable && <Button type="submit" disabled={busy || !options.canEditCompensation}>
            {busy ? "Saving…" : item.id ? "Save draft" : "Save offer draft"}
          </Button>}
            {item.status === "Draft" && canManage && item.id && <Button type="button" disabled={busy}
            onClick={() => void act(() => api.submit(company, item))}>Submit for approval</Button>}
          {item.status === "Approved" && canManage && <Button type="button" disabled={busy}
            onClick={() => void act(() => api.issue(company, item))}>Issue offer</Button>}
          {["Approved", "Issued", "Declined", "Expired"].includes(item.status) && canManage && item.id && !amending &&
            <Button type="button" variant="outline" disabled={busy} onClick={() => setAmending(true)}>Start amendment</Button>}
          {["Draft", "Approved", "Issued", "PendingApproval"].includes(item.status) && canManage && item.id &&
            <Button type="button" variant="outline" disabled={busy}
              onClick={() => void act(() => api.withdraw(company, item))}>Withdraw</Button>}
          {item.status === "Issued" && <Button type="button" variant="outline" onClick={() => window.print()}><Printer /> Print offer</Button>}
          {item.status === "Issued" && canManage && <Button type="button" variant="outline" disabled={busy}
            onClick={() => void act(() => api.resend(company, item))}>Resend notification</Button>}
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button>
        </DialogActions>
      </form>
      {currentDetail?.approval && <section className="space-y-2 border-t pt-3">
        <h3 className="text-base font-semibold">Centralized approval</h3>
        <p>Request {currentDetail.approval.request.requestId} · status {currentDetail.approval.request.status}</p>
        {currentDetail.approval.levels?.map(level => <p key={level.number} className="text-sm">
          Level {level.number}: {level.name} · {level.status} · {level.approvedTasks}/{level.totalTasks}
        </p>)}
      </section>}
      {currentDetail?.history && <section className="space-y-2 border-t pt-3">
        <h3 className="text-base font-semibold">Offer history</h3>
        <ol className="max-h-44 space-y-2 overflow-auto text-sm">
          {currentDetail.history.map((entry, index) => <li key={`${entry.occurredAtUtc}:${index}`}>
            {entry.action} · {entry.status} · {new Date(entry.occurredAtUtc).toLocaleString()}
          </li>)}
        </ol>
      </section>}
      {item.status === "Accepted" && <section className="space-y-3 border-t pt-3">
        <h3 className="text-base font-semibold">Complete hiring</h3>
        {!canReadEmployees ? <Alert>Employee directory access is required to link this candidate to HRIS.</Alert>
          : hiringOptions.isPending ? <LoadingState className="p-0">Loading eligible HRIS employments…</LoadingState>
            : hiringOptions.error ? <ErrorState className="p-4" message={hiringOptions.error.message} onRetry={() => void hiringOptions.refetch()} />
              : hiringOptions.data?.isComplete
                ? <div className="space-y-2">
                  <Alert>Hiring is complete. Candidate is linked to an HRIS employment.</Alert>
                  {canManagePersonnelContracts && personnelContractUrl && <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">Continue in Personnel to prepare the employment contract using the existing HRIS employment. No contract is created until you save the draft.</p>
                    <Link className="inline-flex items-center rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted" to={personnelContractUrl.pathname} state={personnelContractUrl.state}>
                      Prepare Personnel contract draft
                    </Link>
                  </div>}
                </div>
                : hiringOptions.data?.isInternalCandidate
                  ? <Alert>Internal employee applications must be completed through the Personnel movement workflow.</Alert>
                  : hiringOptions.data && <div className="space-y-3">
                    <Alert>Create or confirm the employment in HRIS first. Recruitment will link to that record and will not create a duplicate employee.</Alert>
                    {hiringOptions.data.employees.length ? <>
                      <FormField label="HRIS employment" htmlFor={`${field}-employment`} required>
                        <SearchableSelect id={`${field}-employment`} required value={employmentId}
                          onValueChange={nextValue => setEmploymentId(nextValue)} placeholder="Select an eligible company employment"
                          options={hiringOptions.data.employees.map(employee => ({ value: employee.id, label: `${employee.employeeNumber} · ${employee.name}` }))} />
                      </FormField>
                      <FormField label="Identity verification reason" htmlFor={`${field}-identity-reason`} required>
                        <Textarea id={`${field}-identity-reason`} required minLength={20} maxLength={500} rows={3}
                          value={identityVerificationReason} onChange={event => setIdentityVerificationReason(event.target.value)} />
                      </FormField>
                      <label className="flex items-start gap-2 text-sm">
                        <Checkbox checked={identityVerified} onChange={event => setIdentityVerified(event.target.checked)} />
                        I verified this candidate’s identity against authoritative records and selected the correct HRIS employment.
                      </label>
                      <Button type="button" disabled={busy || !employmentId || !identityVerified ||
                        identityVerificationReason.trim().length < 20} onClick={() => void completeHiring()}>
                        {busy ? "Completing hiring…" : "Complete hiring"}
                      </Button>
                    </> : <p className="text-sm text-muted-foreground">No eligible HRIS employments are available. Create the employment through the Organization workflow, then reload.</p>}
                  </div>}
      </section>}
      {item.status === "Accepted" && <section className="space-y-2 border-t pt-3">
        <h3 className="text-base font-semibold">Pre-employment employee documents</h3>
        {employeeDocuments.isPending ? <LoadingState className="p-0">Loading linked documents…</LoadingState>
          : employeeDocuments.error ? <ErrorState className="p-4" message={employeeDocuments.error.message} onRetry={() => void employeeDocuments.refetch()} />
            : employeeDocuments.data?.length ? <ul className="space-y-2">
              {employeeDocuments.data.map(document => {
                const key = `${document.documentId}:${document.versionId}`
                return <li key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
                  <span>{document.documentTypeName}: {document.name} · {document.verificationStatus}</span>
                  <Button type="button" size="sm" variant="outline" disabled={downloadingDocument === key}
                    onClick={() => void downloadEmployeeDocument(document)}>
                    {downloadingDocument === key ? "Downloading…" : "Download"}
                  </Button>
                </li>
              })}
            </ul> : <p className="text-sm text-muted-foreground">No Employee Files documents were linked to this application.</p>}
      </section>}
    </div>
  </Dialog>
}
