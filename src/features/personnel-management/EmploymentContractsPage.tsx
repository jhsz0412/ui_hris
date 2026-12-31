import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useLocation, useNavigate } from "react-router-dom"
import { FileText, Plus } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useAccount } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { requestStatus } from "@/features/approvals/inbox-api"
import { contractsApi, type Contract, type ContractFilters, type ContractInput, type ContractKind, type ContractOptions } from "./contracts-api"

const nullable = (value: string) => value.trim() || null
const dateValue = (value: string | null | undefined) => value ?? ""
function errorText(error: unknown) { return error instanceof Error ? error.message : "The request failed." }
function dateValid(input: ContractInput) {
  if (!input.contractNumber || !input.employeeId || !input.contractTypeId || !input.startDate) return "Complete the required fields."
  if (input.endDate && input.endDate < input.startDate) return "End date must follow the start date."
  if (Boolean(input.probationStartDate) !== Boolean(input.probationEndDate)) return "Enter both probation dates."
  if (input.probationStartDate && input.probationStartDate < input.startDate) return "Probation must start on or after the contract start."
  if (input.probationStartDate && input.probationEndDate && input.probationEndDate < input.probationStartDate) return "Probation end must follow its start."
  if (input.endDate && input.probationEndDate && input.probationEndDate > input.endDate) return "Probation must end within the contract."
  return ""
}

type RecruitmentContractHandoff = {
  companyId: string; employeeId: string; departmentId: string | null; positionId: string | null
  startDate: string; jobTitle: string; offerNumber: string; terms: string | null
}

function parseRecruitmentHandoff(value: unknown): RecruitmentContractHandoff | null {
  if (!value || typeof value !== "object") return null
  const handoff = value as Record<string, unknown>
  const isGuid = (input: unknown): input is string =>
    typeof input === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(input)
  const isOptionalGuid = (input: unknown): input is string | null => input === null || input === undefined || isGuid(input)
  if (handoff.source !== "recruitment" || !isGuid(handoff.companyId) || !isGuid(handoff.employeeId) ||
    !isOptionalGuid(handoff.departmentId) || !isOptionalGuid(handoff.positionId) ||
    typeof handoff.startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(handoff.startDate) ||
    typeof handoff.jobTitle !== "string" || handoff.jobTitle.length > 200 ||
    typeof handoff.offerNumber !== "string" || handoff.offerNumber.length > 50 ||
    (handoff.terms !== null && handoff.terms !== undefined &&
      (typeof handoff.terms !== "string" || handoff.terms.length > 10000)) ||
    (handoff.remarks !== undefined && typeof handoff.remarks !== "string")) return null
  return {
    companyId: handoff.companyId, employeeId: handoff.employeeId,
    departmentId: handoff.departmentId ?? null, positionId: handoff.positionId ?? null,
    startDate: handoff.startDate, jobTitle: handoff.jobTitle, offerNumber: handoff.offerNumber,
    terms: typeof handoff.terms === "string" ? handoff.terms : null,
  }
}

function ContractForm({ companyId, item, linked, prefill, options, contracts, onClose, onSaved }: {
  companyId: string; item?: Contract; linked?: { source: Contract; kind: ContractKind }; options: ContractOptions; contracts: Contract[]
  prefill?: Partial<ContractInput>
  onClose: () => void; onSaved: () => void
}) {
  const [form, setForm] = useState<ContractInput>({
    kind: item?.kind ?? linked?.kind ?? "New",
    contractNumber: item?.contractNumber ?? "", employeeId: item?.employeeId ?? linked?.source.employeeId ??
      (prefill?.employeeId && options.employees.some(option => option.id === prefill.employeeId) ? prefill.employeeId : ""),
    contractTypeId: item?.contractTypeId ?? "", startDate: item?.startDate ?? prefill?.startDate ?? "",
    endDate: item?.endDate ?? null, notes: item?.notes ?? null,
    probationStartDate: item?.probationStartDate ?? null, probationEndDate: item?.probationEndDate ?? null,
    departmentId: item?.departmentId ?? (prefill?.departmentId && options.departments.some(option => option.id === prefill.departmentId)
      ? prefill.departmentId : null),
    positionId: item?.positionId ?? (prefill?.positionId && options.positions.some(option => option.id === prefill.positionId)
      ? prefill.positionId : null),
    jobTitle: item?.jobTitle ?? prefill?.jobTitle ?? null, terms: item?.terms ?? prefill?.terms ?? null,
    remarks: item?.remarks ?? item?.notes ?? prefill?.remarks ?? null,
    previousContractId: item?.previousContractId ?? linked?.source.id ?? null, isPrimary: item?.isPrimary ?? true,
    rowVersion: item?.rowVersion,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const set = <K extends keyof ContractInput>(key: K, value: ContractInput[K]) => setForm(previous => ({ ...previous, [key]: value }))
  const employeeOptions = [...options.employees]
  if (item && !employeeOptions.some(option => option.id === item.employeeId)) employeeOptions.push({ id: item.employeeId, employeeNumber: item.employeeNumber, name: item.employeeName })
  if (linked && !employeeOptions.some(option => option.id === linked.source.employeeId)) employeeOptions.push({ id: linked.source.employeeId, employeeNumber: linked.source.employeeNumber, name: linked.source.employeeName })
  const invalidPrefillReference = Boolean(
    (prefill?.employeeId && !options.employees.some(option => option.id === prefill.employeeId)) ||
    (prefill?.departmentId && !options.departments.some(option => option.id === prefill.departmentId)) ||
    (prefill?.positionId && !options.positions.some(option => option.id === prefill.positionId)),
  )
  const typeOptions = [...options.contractTypes]
  if (item && !typeOptions.some(option => option.id === item.contractTypeId)) typeOptions.push({ id: item.contractTypeId, code: item.contractTypeCode, name: item.contractTypeName })

  async function save(event: FormEvent) {
    event.preventDefault()
    const input = { ...form, contractNumber: form.contractNumber.trim(),
      jobTitle: nullable(form.jobTitle ?? ""), terms: nullable(form.terms ?? ""), remarks: nullable(form.remarks ?? "") }
    const validation = dateValid(input)
    if (validation) return setError(validation)
    if (input.kind !== "New" && !input.previousContractId) return setError("Choose a previous contract for a renewal or amendment.")
    setBusy(true); setError("")
    try { await contractsApi.save(companyId, input, item?.id); onSaved() }
    catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  return <Dialog title={item ? "Edit contract draft" : "New employment contract"} size="lg" onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Contract number" htmlFor="contract-number" required><Input id="contract-number" required maxLength={50} disabled={busy} value={form.contractNumber} onChange={e => set("contractNumber", e.target.value)} /></FormField>
        <FormField label="Contract action" htmlFor="contract-kind" required><Select id="contract-kind" value={form.kind} disabled={busy || Boolean(item)} onChange={e => set("kind", e.target.value as ContractInput["kind"])}><option value="New">New contract</option><option value="Renewal">Renewal</option><option value="Amendment">Amendment</option></Select></FormField>
        <FormField label="Employee / company employment" htmlFor="contract-employee" required><SearchableSelect id="contract-employee" required disabled={busy} value={form.employeeId}
          onValueChange={nextValue => setForm(previous => ({ ...previous, employeeId: nextValue, previousContractId: null }))}
          placeholder="Select employee"
          options={employeeOptions.map(e => ({ value: e.id, label: e.employeeNumber ? `${e.employeeNumber} · ${e.name}` : e.name }))} /></FormField>
        <FormField label="Contract type" htmlFor="contract-type" required><SearchableSelect id="contract-type" required disabled={busy} value={form.contractTypeId}
          onValueChange={nextValue => set("contractTypeId", nextValue)} placeholder="Select type"
          options={typeOptions.map(t => ({ value: t.id, label: `${t.name} (${t.code})` }))} /></FormField>
        <FormField label="Previous contract" htmlFor="previous-contract" required={form.kind !== "New"}><SearchableSelect id="previous-contract" required={form.kind !== "New"} disabled={busy} value={form.previousContractId ?? ""}
          onValueChange={nextValue => set("previousContractId", nullable(nextValue))} placeholder="None"
          options={contracts.filter(c => c.id !== item?.id && (!form.employeeId || c.employeeId === form.employeeId)).map(c => ({ value: c.id, label: c.contractNumber }))} /></FormField>
        {([ ["Start date", "startDate"], ["End date", "endDate"], ["Probation start", "probationStartDate"], ["Probation end", "probationEndDate"] ] as const).map(([label, key]) => <FormField key={key} label={label} htmlFor={key} required={key === "startDate"}><Input id={key} type="date" required={key === "startDate"} disabled={busy} value={dateValue(form[key])} onChange={e => set(key, (key === "startDate" ? e.target.value : nullable(e.target.value)) as ContractInput[typeof key])} /></FormField>)}
        <FormField label="Contractual department" htmlFor="contract-department"><SearchableSelect id="contract-department" disabled={busy} value={form.departmentId ?? ""}
          onValueChange={nextValue => set("departmentId", nullable(nextValue))} placeholder="None"
          options={(options.departments ?? []).map(d => ({ value: d.id, label: d.name }))} /></FormField>
        <FormField label="Contractual position" htmlFor="contract-position"><SearchableSelect id="contract-position" disabled={busy} value={form.positionId ?? ""}
          onValueChange={nextValue => set("positionId", nullable(nextValue))} placeholder="None"
          options={(options.positions ?? []).map(p => ({ value: p.id, label: p.name }))} /></FormField>
        <FormField label="Job title" htmlFor="contract-title"><Input id="contract-title" maxLength={200} disabled={busy} value={form.jobTitle ?? ""} onChange={e => set("jobTitle", nullable(e.target.value))} /></FormField>
      </div>
      {invalidPrefillReference && <Alert variant="destructive">One or more Recruitment references are no longer available in this company. Select current Personnel records before saving.</Alert>}
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.isPrimary} disabled={busy} onChange={e => set("isPrimary", e.target.checked)} />Primary contract</label>
      <FormField label="Terms" htmlFor="contract-terms"><Textarea id="contract-terms" rows={5} maxLength={10000} disabled={busy} value={form.terms ?? ""} onChange={e => set("terms", nullable(e.target.value))} /></FormField>
      <FormField label="Remarks" htmlFor="contract-remarks"><Textarea id="contract-remarks" rows={3} maxLength={2000} disabled={busy} value={form.remarks ?? ""} onChange={e => set("remarks", nullable(e.target.value))} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save draft"}</Button></DialogActions>
    </form>
  </Dialog>
}

function ContractDetails({ companyId, id, canManage, options, contracts, onClose, onEdit, onLinked, onChanged }: {
  companyId: string; id: string; canManage: boolean; options?: ContractOptions; contracts: Contract[]; onClose: () => void; onEdit: (item: Contract) => void; onLinked: (item: Contract, kind: ContractKind) => void; onChanged: () => void
}) {
  const client = useQueryClient()
  const detail = useQuery({ queryKey: ["contract", companyId, id], queryFn: ({ signal }) => contractsApi.get(companyId, id, signal), retry: false })
  const versions = useQuery({ queryKey: ["contract-versions", companyId, id], queryFn: ({ signal }) => contractsApi.versions(companyId, id, signal), retry: false })
  const attachments = useQuery({ queryKey: ["contract-attachments", companyId, id], queryFn: ({ signal }) => contractsApi.attachments(companyId, id, signal), retry: false })
  const approvalId = detail.data?.approvalRequestId
  const approval = useQuery({ queryKey: ["contract-approval", companyId, approvalId],
    queryFn: ({ signal }) => contractsApi.approval(companyId, id, signal), enabled: Boolean(approvalId), retry: false })
  const [file, setFile] = useState<File | null>(null)
  const [signedDate, setSignedDate] = useState("")
  const [signedAttachmentId, setSignedAttachmentId] = useState("")
  const [terminationDate, setTerminationDate] = useState("")
  const [terminationReason, setTerminationReason] = useState("")
  const [confirmTerminate, setConfirmTerminate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const item = detail.data
  function refresh() { void client.invalidateQueries({ queryKey: ["contract", companyId, id] }); void client.invalidateQueries({ queryKey: ["contract-attachments", companyId, id] }); void client.invalidateQueries({ queryKey: ["contract-versions", companyId, id] }); void client.invalidateQueries({ queryKey: ["contract-approval", companyId] }); onChanged() }
  async function act(operation: () => Promise<unknown>) { setBusy(true); setError(""); try { await operation(); refresh(); setFile(null); setConfirmCancel(false); setDeleteId(null) } catch (cause) { setError(errorText(cause)) } finally { setBusy(false) } }
  async function download(attachment: { id: string; fileName: string }) {
    await act(async () => { const blob = await contractsApi.download(companyId, id, attachment.id); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = attachment.fileName; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000) })
  }
  return <Dialog title={item ? item.contractNumber : "Employment contract"} size="lg" onClose={onClose}>
    {detail.isPending ? <LoadingState className="p-0">Loading contract…</LoadingState> : detail.error ? <Alert variant="destructive">{errorText(detail.error)}</Alert> : item && <div className="space-y-5 text-sm">
      <dl className="grid gap-3 sm:grid-cols-2">
        {([ ["Employee", `${item.employeeNumber} · ${item.employeeName}`], ["Contract action", item.kind ?? "New"], ["Contract status", item.status], ["Approval status", approvalId ? (approval.data ? requestStatus[approval.data.request.status as keyof typeof requestStatus] : approval.isPending ? "Loading" : approval.error ? "Unavailable" : "Pending") : "Not submitted"], ["Signature status", item.signedDate && item.signedAttachmentId ? "Confirmed" : "Awaiting signature"], ["Employment status", item.employmentStatusName || "See employee record"], ["Activation", item.status === "Signed" && !item.activatedDate ? `Awaiting activation (start ${item.startDate})` : item.activatedDate], ["Contract type", item.contractTypeName], ["Version", String(item.version ?? 1)], ["Start date", item.startDate], ["End date", item.endDate], ["Signed date", item.signedDate], ["Termination date", item.terminationDate], ["Probation", item.probationStartDate && item.probationEndDate ? `${item.probationStartDate} to ${item.probationEndDate}` : null], ["Department", options?.departments?.find(d => d.id === item.departmentId)?.name ?? item.departmentName ?? item.departmentId], ["Position", options?.positions?.find(p => p.id === item.positionId)?.name ?? item.positionName ?? item.positionId], ["Job title", item.jobTitle], ["Previous contract", contracts.find(c => c.id === item.previousContractId)?.contractNumber ?? item.previousContractId], ["Superseded by", contracts.find(c => c.id === item.supersededByContractId)?.contractNumber ?? item.supersededByContractId], ["Primary", item.isPrimary ? "Yes" : "No"] ] as const).map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd>{value || "—"}</dd></div>)}
        {item.terms && <div className="sm:col-span-2"><dt className="text-muted-foreground">Terms</dt><dd className="whitespace-pre-wrap">{item.terms}</dd></div>}
        {(item.remarks || item.notes) && <div className="sm:col-span-2"><dt className="text-muted-foreground">Remarks</dt><dd className="whitespace-pre-wrap">{item.remarks ?? item.notes}</dd></div>}
      </dl>
      {contracts.some(c => c.previousContractId === item.id) && <section><h3 className="text-base font-semibold">Linked renewals and amendments</h3><ul>{contracts.filter(c => c.previousContractId === item.id).map(c => <li key={c.id}>{c.kind ?? "Linked"} · {c.contractNumber} · {c.status}</li>)}</ul></section>}
      {approvalId && <section className="space-y-2"><h3 className="text-base font-semibold">Approval progress</h3>{approval.error ? <Alert variant="destructive">{errorText(approval.error)}</Alert> : approval.data ? <><p>Submitted {new Date(approval.data.submittedAtUtc).toLocaleString()} · {requestStatus[approval.data.request.status as keyof typeof requestStatus] ?? "Unknown"}</p><ol className="space-y-1">{approval.data.levels?.map(level => <li key={level.number}>{level.number}. {level.name}: {level.status} ({level.approvedTasks}/{level.totalTasks})</li>)}</ol>{approval.data.completedAtUtc && <p>Completed {new Date(approval.data.completedAtUtc).toLocaleString()}</p>}{approval.data.appliedAtUtc && <p>Applied {new Date(approval.data.appliedAtUtc).toLocaleString()}</p>}<a className="underline" href="/approvals/inbox">Open approval inbox</a></> : <p>Loading approval progress…</p>}</section>}
      <section><h3 className="text-base font-semibold">Versions</h3>{versions.isPending ? <LoadingState className="p-0">Loading versions…</LoadingState> : versions.error ? <Alert variant="destructive">{errorText(versions.error)}</Alert> : <ul className="space-y-1">{versions.data?.map(v => <li key={v.id}>Version {v.version} · {new Date(v.recordedAtUtc).toLocaleString()}</li>)}</ul>}</section>
      <section className="space-y-2"><h3 className="text-base font-semibold">Private attachments</h3>{attachments.isPending ? <LoadingState className="p-0">Loading attachments…</LoadingState> : attachments.error ? <Alert variant="destructive">{errorText(attachments.error)}</Alert> : !attachments.data?.length ? <p>No attachments.</p> : <ul className="space-y-2">{attachments.data.map(a => <li key={a.id} className="flex flex-wrap items-center gap-2"><span>{a.fileName} ({Math.ceil(a.fileSize / 1024)} KB)</span><Button size="xs" variant="outline" disabled={busy} onClick={() => void download(a)}>Download</Button>{canManage && item.status === "Draft" && <Button size="xs" variant="destructive" disabled={busy} onClick={() => setDeleteId(a.id)}>Delete</Button>}{deleteId === a.id && <Button size="xs" disabled={busy} onClick={() => void act(() => contractsApi.deleteAttachment(companyId, item, a.id))}>Confirm delete</Button>}</li>)}</ul>}
        {canManage && (item.status === "Draft" || item.status === "Approved") && <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); if (file) void act(() => contractsApi.upload(companyId, item, file)) }}><Input aria-label="Attachment file" type="file" accept=".pdf,.jpg,.jpeg,.png,.docx" disabled={busy} onChange={e => setFile(e.target.files?.[0] ?? null)} /><Button type="submit" disabled={busy || !file}>Upload attachment</Button></form>}
      </section>
      {canManage && item.status === "Approved" && <form className="space-y-2 rounded-md border p-3" onSubmit={e => { e.preventDefault(); if (signedDate && signedAttachmentId) void act(() => contractsApi.confirmSignature(companyId, item, signedDate, signedAttachmentId)) }}><h3 className="text-base font-semibold">Confirm signature</h3><p className="text-muted-foreground">Upload the signed document, then select it below.</p><FormField label="Signed date" htmlFor="confirm-signed-date" required><Input id="confirm-signed-date" type="date" required value={signedDate} disabled={busy} onChange={e => setSignedDate(e.target.value)} /></FormField><FormField label="Signed document" htmlFor="signed-attachment" required><SearchableSelect id="signed-attachment" required value={signedAttachmentId} disabled={busy}
        onValueChange={nextValue => setSignedAttachmentId(nextValue)} placeholder="Select uploaded document"
        options={attachments.data?.map(a => ({ value: a.id, label: a.fileName }))} /></FormField><Button type="submit" disabled={busy || !signedDate || !signedAttachmentId}>Confirm signature</Button></form>}
      {canManage && ["Active", "Signed"].includes(item.status) && <form className="space-y-2 rounded-md border p-3" onSubmit={e => { e.preventDefault(); if (!terminationDate || !terminationReason.trim()) return; if (!confirmTerminate) { setConfirmTerminate(true); return } void act(() => contractsApi.terminate(companyId, item, terminationDate, terminationReason.trim())) }}><h3 className="text-base font-semibold">Terminate contract</h3><FormField label="Termination date" htmlFor="termination-date" required><Input id="termination-date" type="date" required value={terminationDate} disabled={busy} onChange={e => { setTerminationDate(e.target.value); setConfirmTerminate(false) }} /></FormField><FormField label="Reason" htmlFor="termination-reason" required><Input id="termination-reason" required value={terminationReason} disabled={busy} onChange={e => { setTerminationReason(e.target.value); setConfirmTerminate(false) }} /></FormField><Button type="submit" variant="destructive" disabled={busy || !terminationDate || !terminationReason.trim()}>{confirmTerminate ? "Confirm termination" : "Terminate contract"}</Button></form>}
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>{canManage && ["Active", "Signed", "Expired"].includes(item.status) && <><Button variant="outline" disabled={busy} onClick={() => onLinked(item, "Renewal")}>Create renewal</Button><Button variant="outline" disabled={busy} onClick={() => onLinked(item, "Amendment")}>Create amendment</Button></>}{canManage && item.status === "Draft" && <><Button disabled={busy} onClick={() => void act(() => contractsApi.submit(companyId, item))}>Submit for approval</Button><Button variant="outline" disabled={busy} onClick={() => onEdit(item)}>Edit draft</Button>{confirmCancel ? <Button variant="destructive" disabled={busy} onClick={() => void act(() => contractsApi.cancel(companyId, item))}>Confirm cancellation</Button> : <Button variant="destructive" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancel draft</Button>}</>}<Button variant="outline" onClick={onClose}>Close</Button></DialogActions>
    </div>}
  </Dialog>
}

function CompanyContracts({ companyId }: { companyId: string }) {
  const account = useAccount()
  const canManage = account.data?.permissions.includes("personnel.contracts.manage") ?? false
  const location = useLocation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [filters, setFilters] = useState<ContractFilters>({})
  const [upcoming, setUpcoming] = useState(false)
  const [withinDays, setWithinDays] = useState(30)
  const [search, setSearch] = useState("")
  const [form, setForm] = useState<{ item?: Contract; linked?: { source: Contract; kind: ContractKind }; prefill?: Partial<ContractInput> } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const locationState = location.state && typeof location.state === "object"
    ? location.state as { recruitmentContractHandoff?: unknown }
    : null
  const hasRecruitmentHandoff = locationState?.recruitmentContractHandoff !== undefined
  const handoff = parseRecruitmentHandoff(locationState?.recruitmentContractHandoff)
  const invalidHandoff = hasRecruitmentHandoff && (!handoff || handoff.companyId !== companyId)
  const handoffDenied = hasRecruitmentHandoff && !account.isPending && !canManage
  const handoffPending = hasRecruitmentHandoff && account.isPending
  const recruitmentPrefill = hasRecruitmentHandoff && handoff && !handoffPending && !handoffDenied && !invalidHandoff
    ? {
      employeeId: handoff.employeeId, departmentId: handoff.departmentId, positionId: handoff.positionId,
      startDate: handoff.startDate, jobTitle: handoff.jobTitle,
      terms: handoff.terms, remarks: handoff.offerNumber ? `Recruitment offer: ${handoff.offerNumber}` : "Prepared from Recruitment",
    }
    : undefined
  const activeForm: typeof form = form ?? (recruitmentPrefill ? { prefill: recruitmentPrefill } : null)
  function clearHandoff() {
    if (hasRecruitmentHandoff) navigate(location.pathname + location.search, { replace: true, state: null })
  }
  const invalidRange = Boolean(filters.expiresFrom && filters.expiresTo && filters.expiresFrom > filters.expiresTo)
  const list = useQuery({ queryKey: ["contracts", companyId, filters], queryFn: ({ signal }) => contractsApi.list(companyId, filters, signal), enabled: !invalidRange, retry: false })
  const expiring = useQuery({ queryKey: ["contracts-expiring", companyId, withinDays], queryFn: ({ signal }) => contractsApi.expiring(companyId, withinDays, signal), enabled: upcoming, retry: false })
  const options = useQuery({ queryKey: ["contract-options", companyId], queryFn: ({ signal }) => contractsApi.options(companyId, signal), retry: false })
  const current = upcoming ? expiring : list
  const rows = (current.data ?? []).filter(c => `${c.contractNumber} ${c.employeeName} ${c.employeeNumber}`.toLowerCase().includes(search.toLowerCase().trim()))
  const update = (key: keyof ContractFilters, value: string) => setFilters(previous => ({ ...previous, [key]: value || undefined }))
  function reload() { void client.invalidateQueries({ queryKey: ["contracts", companyId] }); void client.invalidateQueries({ queryKey: ["contracts-expiring", companyId] }) }
  return <div className="space-y-6"><PageHeader title="Employment Contracts" description="Company employment contracts and draft records." actions={canManage && !hasRecruitmentHandoff && <Button onClick={() => setForm({})}><Plus size={16} /> New contract</Button>} />
    {handoffPending && <LoadingState className="p-0">Checking Personnel contract permission…</LoadingState>}
    {handoffDenied && <Alert variant="destructive">Personnel contract management permission is required to prepare a contract from Recruitment.</Alert>}
    {invalidHandoff && <Alert variant="destructive">The Recruitment handoff is incomplete, invalid, or belongs to another company. Select the employee and contract details in Personnel.</Alert>}
    {recruitmentPrefill && <Alert variant="success">Recruitment details are prefilled. Saving creates a standard Personnel contract draft; approval and signature remain in Personnel.</Alert>}
    {notice && <Alert variant="success">{notice}</Alert>}
    {invalidRange && <Alert variant="destructive">Expiration start must be on or before expiration end.</Alert>}
    <DirectorySurface title="Contracts" summary={current.data ? `${rows.length} contracts` : undefined} toolbar={<div className="space-y-3"><div className="flex flex-wrap items-center gap-2"><Button type="button" variant={upcoming ? "outline" : "default"} onClick={() => setUpcoming(false)}>All contracts</Button><Button type="button" variant={upcoming ? "default" : "outline"} onClick={() => setUpcoming(true)}>Upcoming expirations</Button>{upcoming && <FormField label="Within days" htmlFor="within-days"><Input id="within-days" type="number" min={1} max={365} value={withinDays} onChange={e => setWithinDays(Math.min(365, Math.max(1, Number(e.target.value) || 1)))} /></FormField>}</div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"><SearchInput label="Search contracts" value={search} onChange={setSearch} />{!upcoming && <><SearchableSelect aria-label="Employee filter" value={filters.employeeId ?? ""}
      onValueChange={nextValue => update("employeeId", nextValue)} placeholder="All employees"
      options={options.data?.employees.map(e => ({ value: e.id, label: `${e.employeeNumber} · ${e.name}` }))} /><Select aria-label="Status filter" value={filters.status ?? ""} onChange={e => update("status", e.target.value)}><option value="">All statuses</option>{["Draft", "Cancelled", "PendingApproval", "Approved", "Signed", "Active", "Rejected", "Expired", "Superseded", "Terminated"].map(s => <option key={s} value={s}>{s}</option>)}</Select><Input aria-label="Expires from" type="date" value={filters.expiresFrom ?? ""} onChange={e => update("expiresFrom", e.target.value)} /><Input aria-label="Expires to" type="date" value={filters.expiresTo ?? ""} onChange={e => update("expiresTo", e.target.value)} /></>}</div></div>}>
      {!upcoming && invalidRange ? <p className="p-5 text-sm">Correct the expiration date range to view contracts.</p> : current.isPending ? <LoadingState rows={3} className="p-5">Loading contracts…</LoadingState> : current.error ? <div className="p-5"><Alert variant="destructive">{errorText(current.error)}</Alert></div> : rows.length ? <DirectoryRows label="Contracts" rows={rows} columns={[{ key: "number", label: "Contract", primary: true, cell: c => <button className="text-left font-medium underline" onClick={() => setViewId(c.id)}>{c.contractNumber}</button> }, { key: "employee", label: "Employee", cell: c => `${c.employeeNumber} · ${c.employeeName}` }, { key: "type", label: "Type", cell: c => c.contractTypeName }, { key: "dates", label: "Dates", cell: c => `${c.startDate} – ${c.endDate ?? "open"}` }, { key: "contract-status", label: "Contract", cell: c => c.status }, { key: "approval-status", label: "Approval", cell: c => c.approvalRequestId ? c.status === "PendingApproval" ? "Pending" : c.status === "Rejected" ? "Rejected" : "See details" : "Not submitted" }, { key: "signature-status", label: "Signature", cell: c => c.signedDate && c.signedAttachmentId ? "Confirmed" : "Awaiting" }, { key: "employment-status", label: "Employment", cell: c => c.employmentStatusName || "See employee record" }] } /> : <EmptyState icon={<FileText />} title={upcoming ? "No upcoming expirations" : "No contracts"} description={upcoming ? "No contracts expire in this window." : "Adjust filters or create a contract draft."} />}
    </DirectorySurface>
    {activeForm && options.isPending && <LoadingState className="p-0">Loading contract form…</LoadingState>}
    {activeForm && options.data && <ContractForm key={activeForm.item?.id ?? activeForm.linked?.source.id ?? "new"} companyId={companyId} item={activeForm.item} linked={activeForm.linked} prefill={activeForm.prefill} options={options.data} contracts={list.data ?? []} onClose={() => { setForm(null); clearHandoff() }} onSaved={() => { setForm(null); clearHandoff(); setNotice("Contract draft saved."); reload() }} />}
    {activeForm && options.error && <Alert variant="destructive">Unable to load contract options: {errorText(options.error)}</Alert>}
    {viewId && <ContractDetails companyId={companyId} id={viewId} canManage={canManage} options={options.data} contracts={list.data ?? []} onClose={() => setViewId(null)} onEdit={item => { setViewId(null); setForm({ item }) }} onLinked={(source, kind) => { setViewId(null); setForm({ linked: { source, kind } }) }} onChanged={reload} />}
  </div>
}

export default function EmploymentContractsPage() {
  const companies = useCompanyIds(); const writeCompany = useWriteCompanyId(); const generation = useCompanyGeneration()
  const companyId = companies.length === 1 ? companies[0] : writeCompany
  if (!companyId || !companies.includes(companyId)) return <div className="space-y-6"><PageHeader title="Employment Contracts" /><Alert>Select one company to view and manage employment contracts.</Alert></div>
  return <CompanyContracts key={`${companyId}:${generation}`} companyId={companyId} />
}
