import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { assessmentsApi, type Assessment, type AssessmentInput, type AssessmentOptions, type Verification } from "./assessments-api"

export default function AssessmentsPage() {
  return <RecruitmentChecks verification={false} />
}

export function VerificationsPage() {
  return <RecruitmentChecks verification />
}

function RecruitmentChecks({ verification }: { verification: boolean }) {
  const companyIds = useCompanyIds()
  const company = companyIds.length === 1 ? companyIds[0] : null
  const generation = useCompanyGeneration()
  const canManage = usePermission(verification ? "recruitment.verifications.manage" : "recruitment.assessments.manage")
  const canSensitive = usePermission(verification ? "recruitment.verifications.sensitive" : "recruitment.assessments.sensitive")
  const writeCompany = useWriteCompanyId()
  return <div className="space-y-5">
    <PageHeader title={verification ? "Background Verification" : "Candidate Assessments"}
      description={verification
        ? "Track consented, job-related verification tasks. Findings and evidence are restricted."
        : "Assign candidate assessments and record authorized results."} />
    {company ? <CheckWorkspace key={`${company}:${generation}:${verification}`} company={company}
      verification={verification} canManage={canManage && company === writeCompany} canSensitive={canSensitive} />
      : <Alert>Select one company to manage recruitment {verification ? "verifications" : "assessments"}.</Alert>}
  </div>
}

function CheckWorkspace({ company, verification, canManage, canSensitive }: {
  company: string; verification: boolean; canManage: boolean; canSensitive: boolean
}) {
  const api = assessmentsApi(company)
  const client = useQueryClient()
  const [status, setStatus] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const assessmentList = useQuery({
    queryKey: ["recruitment-checks", company, "assessments", status],
    queryFn: ({ signal }) => api.assessmentList(0, status, signal),
    enabled: !verification,
  })
  const verificationList = useQuery({
    queryKey: ["recruitment-checks", company, "verifications", status],
    queryFn: ({ signal }) => api.verificationList(0, status, signal),
    enabled: verification,
  })
  const options = useQuery({
    queryKey: ["recruitment-checks", company, verification ? "verification-options" : "assessment-options"],
    queryFn: ({ signal }) => verification ? api.verificationOptions(signal) : api.assessmentOptions(signal),
    enabled: canManage,
  })
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ["recruitment-checks", company] })
  }
  const pending = verification ? verificationList.isPending : assessmentList.isPending
  const failed = verification ? verificationList.isError : assessmentList.isError
  const error = verification ? verificationList.error : assessmentList.error
  const rows: (Assessment | Verification)[] = verification
    ? verificationList.data ?? [] : assessmentList.data ?? []
  const selected = rows.find(row => row.id === selectedId)

  return <>
    <DirectorySurface title={verification ? "Verification checklist" : "Assessment assignments"} toolbar={<div className="grid gap-3 sm:grid-cols-2">
      <FormField label="Status" htmlFor="recruitment-check-status">
        <Select id="recruitment-check-status" value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {(verification
            ? ["Pending", "InProgress", "Verified", "Concern", "Cancelled"]
            : ["Pending", "Completed", "Passed", "Failed", "Cancelled"]).map(item => <option value={item} key={item}>{statusName(item)}</option>)}
        </Select>
      </FormField>
      {canManage && <div className="flex items-end">
        <Button type="button" disabled={!options.data} onClick={() => setShowCreate(true)}>
          {verification ? "Add verification requirement" : "Assign assessment"}
        </Button>
      </div>}
      {options.error && <div className="sm:col-span-2"><Alert variant="destructive">{options.error.message}</Alert></div>}
    </div>}>
      {pending ? <p role="status" className="p-4">Loading {verification ? "verifications" : "assessments"}…</p>
        : failed ? <Alert variant="destructive">{error?.message}</Alert>
          : rows.length ? <DirectoryRows rows={rows} label={verification ? "Candidate verifications" : "Candidate assessments"} columns={[
            { key: "candidate", label: "Candidate", primary: true, cell: row => <div>
              <Button type="button" variant="link" onClick={() => setSelectedId(row.id)}>{row.candidateName}</Button>
              <div className="text-xs text-muted-foreground">{row.applicationNumber} · {row.vacancyTitle}</div>
            </div> },
            { key: "type", label: verification ? "Requirement" : "Assessment", cell: row => row.typeName },
            { key: "owner", label: verification ? "Verifier" : "Assigned to", cell: row =>
              "responsibleVerifierName" in row ? row.responsibleVerifierName : row.assignedToName ?? "Not assigned" },
            { key: "due", label: verification ? "Consent" : "Due date", cell: row =>
              "consentObtained" in row ? row.consentObtained ? "Recorded" : "Not recorded" : row.dueOn ?? "—" },
            { key: "result", label: "Result", cell: row => <Badge variant={row.status === "Concern" || row.status === "Failed" ? "destructive"
              : ["Passed", "Verified", "Completed"].includes(row.status) ? "outline" : "muted"}>{statusName(row.status)}</Badge> },
          ]} /> : <EmptyState title={`No ${verification ? "verification requirements" : "assessments"} match these filters`} />}
    </DirectorySurface>
    {showCreate && options.data && <CreateDialog key={`new:${verification}`} api={api} options={options.data}
      verification={verification} onClose={() => setShowCreate(false)} onSaved={() => { setShowCreate(false); void refresh() }} />}
    {selected && <DetailDialog
      key={`${selectedId}:${verification}:${selected.rowVersion}`} api={api} item={selected}
      options={options.data} verification={verification} canManage={canManage} canSensitive={canSensitive}
      onClose={() => setSelectedId(null)} onChanged={() => void refresh()} />}
  </>
}

function CreateDialog({ api, options, verification, onClose, onSaved }: {
  api: ReturnType<typeof assessmentsApi>; options: AssessmentOptions; verification: boolean
  onClose: () => void; onSaved: () => void
}) {
  const [applicationId, setApplicationId] = useState("")
  const [typeId, setTypeId] = useState("")
  const [employeeId, setEmployeeId] = useState("")
  const [instructions, setInstructions] = useState("")
  const [scheduledOn, setScheduledOn] = useState("")
  const [dueOn, setDueOn] = useState("")
  const [maximumScore, setMaximumScore] = useState("")
  const [passingScore, setPassingScore] = useState("")
  const [consentEvidence, setConsentEvidence] = useState("")
  const [consentObtained, setConsentObtained] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError("")
    setBusy(true)
    try {
      if (verification) {
        await api.createVerification({ applicationId, typeId, responsibleVerifierId: employeeId,
          consentObtained, consentEvidence: consentEvidence.trim() || null })
      } else {
        const body: AssessmentInput = { applicationId, typeId, assignedToEmployeeId: employeeId || null,
          instructions: instructions.trim() || null, scheduledOn: scheduledOn || null, dueOn: dueOn || null,
          maximumScore: maximumScore === "" ? null : Number(maximumScore),
          passingScore: passingScore === "" ? null : Number(passingScore), rowVersion: null }
        await api.createAssessment(body)
      }
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the assignment.")
    } finally { setBusy(false) }
  }

  return <Dialog title={verification ? "Add verification requirement" : "Assign candidate assessment"} size="lg"
    onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={event => void submit(event)}>
      <FormField label="Application" htmlFor="check-application" required>
        <Select id="check-application" value={applicationId} onChange={event => setApplicationId(event.target.value)} required>
          <option value="">Select an eligible application</option>
          {options.applications.map(item => <option key={item.id} value={item.id}>
            {item.number} · {item.candidateName} · {item.vacancyTitle}
          </option>)}
        </Select>
      </FormField>
      <FormField label={verification ? "Verification requirement" : "Assessment type"} htmlFor="check-type" required>
        <Select id="check-type" value={typeId} onChange={event => setTypeId(event.target.value)} required>
          <option value="">Select a type</option>{options.types.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
      </FormField>
      <FormField label={verification ? "Responsible verifier" : "Assigned evaluator"} htmlFor="check-owner" required={verification}>
        <Select id="check-owner" value={employeeId} onChange={event => setEmployeeId(event.target.value)} required={verification}>
          <option value="">{verification ? "Select verifier" : "Unassigned"}</option>
          {options.employees.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
      </FormField>
      {verification ? <>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={consentObtained} onChange={event => setConsentObtained(event.target.checked)} />
          Candidate consent has been obtained
        </label>
        {consentObtained && <FormField label="Consent record or evidence reference" htmlFor="check-consent" required>
          <Input id="check-consent" maxLength={500} required value={consentEvidence} onChange={event => setConsentEvidence(event.target.value)} />
        </FormField>}
        <p className="text-sm text-muted-foreground">Verification remains pending until consent is recorded. Do not record unrelated or unlawful checks.</p>
      </> : <>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Scheduled date" htmlFor="check-scheduled"><Input id="check-scheduled" type="date" value={scheduledOn} onChange={event => setScheduledOn(event.target.value)} /></FormField>
          <FormField label="Deadline" htmlFor="check-due"><Input id="check-due" type="date" value={dueOn} onChange={event => setDueOn(event.target.value)} /></FormField>
          <FormField label="Maximum score" htmlFor="check-max"><Input id="check-max" type="number" min={0} step="0.01" value={maximumScore} onChange={event => setMaximumScore(event.target.value)} /></FormField>
          <FormField label="Passing score" htmlFor="check-pass"><Input id="check-pass" type="number" min={0} step="0.01" value={passingScore} onChange={event => setPassingScore(event.target.value)} /></FormField>
        </div>
        <FormField label="Instructions" htmlFor="check-instructions">
          <textarea id="check-instructions" maxLength={2000} className="min-h-20 w-full rounded-md border border-border bg-background p-2 text-sm"
            value={instructions} onChange={event => setInstructions(event.target.value)} />
        </FormField>
      </>}
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy || !applicationId || !typeId || verification && !employeeId}>
          {busy ? "Saving…" : "Save"}
        </Button></div>
    </form>
  </Dialog>
}

function DetailDialog({ api, item, options, verification, canManage, canSensitive, onClose, onChanged }: {
  api: ReturnType<typeof assessmentsApi>; item: Assessment | Verification; options?: AssessmentOptions
  verification: boolean; canManage: boolean; canSensitive: boolean; onClose: () => void; onChanged: () => void
}) {
  const [evaluatorId, setEvaluatorId] = useState("responsibleVerifierId" in item
    ? item.responsibleVerifierId : item.assignedToEmployeeId ?? "")
  const [score, setScore] = useState("")
  const [remarks, setRemarks] = useState("")
  const [status, setStatus] = useState(verification ? item.status : "Pending")
  const [consent, setConsent] = useState("consentObtained" in item && item.consentObtained)
  const [consentEvidence, setConsentEvidence] = useState("consentEvidence" in item ? item.consentEvidence ?? "" : "")
  const [findings, setFindings] = useState("findings" in item ? item.findings ?? "" : "")
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const closed = verification ? ["Verified", "Concern", "Cancelled"].includes(item.status) : item.status !== "Pending"

  async function run(action: () => Promise<unknown>) {
    setError("")
    setBusy(true)
    try { await action(); onChanged() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update this record.") }
    finally { setBusy(false) }
  }

  const details = verification ? item as Verification : item as Assessment

  return <Dialog title={`${verification ? "Verification" : "Assessment"} · ${item.candidateName}`} size="lg"
    onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{item.applicationNumber} · {item.vacancyTitle} · {item.typeName}</p>
      <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{statusName(item.status)}</Badge>
        {"consentObtained" in item && <Badge variant={item.consentObtained ? "outline" : "muted"}>{item.consentObtained ? "Consent recorded" : "Consent required"}</Badge>}
      </div>
      {verification ? <VerificationDetails api={api} item={item as Verification} options={options} canManage={canManage}
        canSensitive={canSensitive} busy={busy} status={status} setStatus={setStatus} consent={consent} setConsent={setConsent}
        consentEvidence={consentEvidence} setConsentEvidence={setConsentEvidence} findings={findings} setFindings={setFindings}
        evaluatorId={evaluatorId} setEvaluatorId={setEvaluatorId} run={run} />
        : <AssessmentDetails api={api} item={item as Assessment} options={options} canManage={canManage} canSensitive={canSensitive}
          busy={busy} evaluatorId={evaluatorId} setEvaluatorId={setEvaluatorId} score={score} setScore={setScore}
          remarks={remarks} setRemarks={setRemarks} run={run} />}
      {!verification && <AttachmentSection api={api} item={details} canManage={canManage && canSensitive} canSensitive={canSensitive}
        file={file} setFile={setFile} closed={closed} run={run} />}
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex justify-end"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button></div>
    </div>
  </Dialog>
}

function AssessmentDetails({ api, item, options, canManage, canSensitive, busy, evaluatorId, setEvaluatorId,
  score, setScore, remarks, setRemarks, run }: {
  api: ReturnType<typeof assessmentsApi>; item: Assessment; options?: AssessmentOptions; canManage: boolean; canSensitive: boolean
  busy: boolean; evaluatorId: string; setEvaluatorId: (value: string) => void; score: string; setScore: (value: string) => void
  remarks: string; setRemarks: (value: string) => void
  run: (action: () => Promise<unknown>) => Promise<void>
}) {
  return <div className="space-y-3">
    <p className="text-sm">{item.instructions || "No special instructions."}</p>
    <dl className="grid gap-2 text-sm sm:grid-cols-2">
      <div><dt className="text-muted-foreground">Scheduled</dt><dd>{item.scheduledOn ?? "—"}</dd></div>
      <div><dt className="text-muted-foreground">Deadline</dt><dd>{item.dueOn ?? "—"}</dd></div>
      {canSensitive && <><div><dt className="text-muted-foreground">Score</dt><dd>{item.score ?? "Not recorded"}{item.maximumScore !== null ? ` / ${item.maximumScore} (pass ${item.passingScore})` : ""}</dd></div>
        <div><dt className="text-muted-foreground">Evaluator</dt><dd>{item.evaluatorName ?? "Not recorded"}</dd></div>
        {item.remarks && <div className="sm:col-span-2"><dt className="text-muted-foreground">Remarks</dt><dd className="whitespace-pre-wrap">{item.remarks}</dd></div>}</>}
    </dl>
    {item.status === "Pending" && canManage && options && <form className="space-y-3 border-t pt-3" onSubmit={event => {
      event.preventDefault()
      void run(() => api.result(item.id, { evaluatorEmployeeId: evaluatorId,
        score: item.maximumScore === null ? null : score === "" ? null : Number(score),
        remarks: remarks.trim() || null, rowVersion: item.rowVersion }))
    }}>
      <h3 className="font-medium">Record result</h3>
      <FormField label="Evaluator" htmlFor="assessment-evaluator" required>
        <Select id="assessment-evaluator" value={evaluatorId} onChange={event => setEvaluatorId(event.target.value)} required>
          <option value="">Select an evaluator</option>{options.employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
        </Select>
      </FormField>
      {item.maximumScore !== null && <FormField label={`Score (maximum ${item.maximumScore})`} htmlFor="assessment-score" required>
        <Input id="assessment-score" type="number" min={0} max={item.maximumScore} step="0.01" value={score} onChange={event => setScore(event.target.value)} required />
      </FormField>}
      {canSensitive && <FormField label="Evaluator remarks" htmlFor="assessment-remarks">
        <textarea id="assessment-remarks" maxLength={2000} className="min-h-20 w-full rounded-md border border-border bg-background p-2 text-sm"
          value={remarks} onChange={event => setRemarks(event.target.value)} />
      </FormField>}
      {!canSensitive && <p className="text-xs text-muted-foreground">Sensitive score details and remarks are hidden by permission.</p>}
      <Button type="submit" disabled={busy || !evaluatorId || item.maximumScore !== null && score === ""}>Save result</Button>
    </form>}
    {item.status === "Pending" && canManage && <Button type="button" variant="outline" disabled={busy}
      onClick={() => void run(() => api.cancelAssessment(item.id, item.rowVersion))}>Cancel assessment</Button>}
  </div>
}

function VerificationDetails({ api, item, options, canManage, canSensitive, busy, status, setStatus, consent, setConsent,
  consentEvidence, setConsentEvidence, findings, setFindings, evaluatorId, setEvaluatorId, run }: {
  api: ReturnType<typeof assessmentsApi>; item: Verification; options?: AssessmentOptions; canManage: boolean; canSensitive: boolean
  busy: boolean; status: string; setStatus: (value: string) => void; consent: boolean; setConsent: (value: boolean) => void
  consentEvidence: string; setConsentEvidence: (value: string) => void; findings: string; setFindings: (value: string) => void
  evaluatorId: string; setEvaluatorId: (value: string) => void; run: (action: () => Promise<unknown>) => Promise<void>
}) {
  const open = !["Verified", "Concern", "Cancelled"].includes(item.status)
  const statuses = item.status === "Pending" ? ["Pending", "InProgress", "Cancelled"]
    : item.status === "InProgress" ? ["InProgress", "Verified", "Concern", "Cancelled"] : [item.status]
  return <div className="space-y-4">
    <dl className="grid gap-2 text-sm sm:grid-cols-2">
      <div><dt className="text-muted-foreground">Responsible verifier</dt><dd>{item.responsibleVerifierName}</dd></div>
      <div><dt className="text-muted-foreground">Consent date</dt><dd>{item.consentObtainedAtUtc ? new Date(item.consentObtainedAtUtc).toLocaleString() : "Not recorded"}</dd></div>
      <div><dt className="text-muted-foreground">Started</dt><dd>{item.startedAtUtc ? new Date(item.startedAtUtc).toLocaleString() : "—"}</dd></div>
      <div><dt className="text-muted-foreground">Completed</dt><dd>{item.completedAtUtc ? new Date(item.completedAtUtc).toLocaleString() : "—"}</dd></div>
      {canSensitive && <><div className="sm:col-span-2"><dt className="text-muted-foreground">Consent evidence</dt><dd>{item.consentEvidence ?? "—"}</dd></div>
        <div className="sm:col-span-2"><dt className="text-muted-foreground">Findings</dt><dd className="whitespace-pre-wrap">{item.findings || "No findings recorded."}</dd></div></>}
    </dl>
    {canManage && options && open && <form className="space-y-3 border-t pt-3" onSubmit={event => {
      event.preventDefault()
      void run(() => api.updateVerification(item.id, { responsibleVerifierId: evaluatorId, status,
        consentObtained: consent, consentEvidence: consentEvidence.trim() || null,
        findings: canSensitive ? findings.trim() || null : null, rowVersion: item.rowVersion }))
    }}>
      <h3 className="font-medium">Update verification</h3>
      <FormField label="Responsible verifier" htmlFor="verification-owner" required>
        <Select id="verification-owner" value={evaluatorId} onChange={event => setEvaluatorId(event.target.value)} required>
          {options.employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
        </Select>
      </FormField>
      <FormField label="Status" htmlFor="verification-status" required>
        <Select id="verification-status" value={status} onChange={event => setStatus(event.target.value)}>
          {statuses.map(value => <option key={value} value={value}>{statusName(value)}</option>)}
        </Select>
      </FormField>
      {!item.consentObtained && <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />
          Candidate consent has been obtained
        </label>
        {consent && <FormField label="Consent record or evidence reference" htmlFor="verification-consent" required>
          <Input id="verification-consent" maxLength={500} value={consentEvidence} onChange={event => setConsentEvidence(event.target.value)} required />
        </FormField>}
      </div>}
      {canSensitive && <FormField label="Sensitive findings" htmlFor="verification-findings">
        <textarea id="verification-findings" maxLength={3000} className="min-h-24 w-full rounded-md border border-border bg-background p-2 text-sm"
          value={findings} onChange={event => setFindings(event.target.value)} />
      </FormField>}
      {!canSensitive && <p className="text-xs text-muted-foreground">Findings and attachments are restricted to sensitive verification access.</p>}
      <Button type="submit" disabled={busy || status !== "Pending" && !item.consentObtained && !consent}>Save verification</Button>
    </form>}
    <AttachmentSection api={api} item={item} canManage={canManage && canSensitive} canSensitive={canSensitive}
      file={null} setFile={() => undefined} closed={!open} run={run} />
  </div>
}

function AttachmentSection({ api, item, canManage, canSensitive, file, setFile, closed, run }: {
  api: ReturnType<typeof assessmentsApi>; item: Assessment | Verification; canManage: boolean; canSensitive: boolean
  file: File | null; setFile: (value: File | null) => void; closed: boolean; run: (action: () => Promise<unknown>) => Promise<void>
}) {
  const verification = "responsibleVerifierId" in item
  const [verificationFile, setVerificationFile] = useState<File | null>(null)
  const selectedFile = verification ? verificationFile : file
  const updateFile = verification ? setVerificationFile : setFile
  const [busy, setBusy] = useState(false)
  return <section className="space-y-2 border-t pt-3">
    <h3 className="font-medium">Restricted attachments</h3>
    {!canSensitive && <p className="text-sm text-muted-foreground">You do not have permission to view or download sensitive attachments.</p>}
    {canSensitive && item.attachments.map(attachment => <div key={attachment.id} className="flex items-center justify-between gap-2 text-sm">
      <span>{attachment.name}</span>
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => {
        void run(async () => {
          const blob = verification
            ? await api.verificationDownload(item.id, attachment.id)
            : await api.assessmentDownload(item.id, attachment.id)
          const href = URL.createObjectURL(blob)
          const link = document.createElement("a")
          link.href = href
          link.download = attachment.name
          link.click()
          setTimeout(() => URL.revokeObjectURL(href), 30000)
        })
      }}>Download</Button>
    </div>)}
    {canManage && !closed && <div className="flex flex-wrap items-end gap-2">
      <FormField label="Add protected attachment" htmlFor={`check-file-${item.id}`}>
        <Input id={`check-file-${item.id}`} type="file" onChange={event => updateFile(event.target.files?.[0] ?? null)} />
      </FormField>
      <Button type="button" variant="outline" disabled={!selectedFile || busy} onClick={() => {
        if (!selectedFile) return
        setBusy(true)
        void run(() => verification ? api.verificationUpload(item.id, selectedFile) : api.assessmentUpload(item.id, selectedFile))
          .finally(() => { setBusy(false); updateFile(null) })
      }}>Upload</Button>
    </div>}
  </section>
}

function statusName(value: string) {
  return value === "InProgress" ? "In progress" : value
}
