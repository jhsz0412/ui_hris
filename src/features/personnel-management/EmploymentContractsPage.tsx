import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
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
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { contractsApi, type Contract, type ContractFilters, type ContractInput, type ContractOptions } from "./contracts-api"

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

function ContractForm({ companyId, item, options, contracts, onClose, onSaved }: {
  companyId: string; item?: Contract; options: ContractOptions; contracts: Contract[]
  onClose: () => void; onSaved: () => void
}) {
  const [form, setForm] = useState<ContractInput>({
    contractNumber: item?.contractNumber ?? "", employeeId: item?.employeeId ?? "",
    contractTypeId: item?.contractTypeId ?? "", startDate: item?.startDate ?? "",
    endDate: item?.endDate ?? null, signedDate: item?.signedDate ?? null, notes: item?.notes ?? null,
    probationStartDate: item?.probationStartDate ?? null, probationEndDate: item?.probationEndDate ?? null,
    departmentId: item?.departmentId ?? null, positionId: item?.positionId ?? null,
    jobTitle: item?.jobTitle ?? null, terms: item?.terms ?? null,
    remarks: item?.remarks ?? item?.notes ?? null,
    previousContractId: item?.previousContractId ?? null, isPrimary: item?.isPrimary ?? true,
    rowVersion: item?.rowVersion,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const set = <K extends keyof ContractInput>(key: K, value: ContractInput[K]) => setForm(previous => ({ ...previous, [key]: value }))
  const employeeOptions = [...options.employees]
  if (item && !employeeOptions.some(option => option.id === item.employeeId)) employeeOptions.push({ id: item.employeeId, employeeNumber: item.employeeNumber, name: item.employeeName })
  const typeOptions = [...options.contractTypes]
  if (item && !typeOptions.some(option => option.id === item.contractTypeId)) typeOptions.push({ id: item.contractTypeId, code: item.contractTypeCode, name: item.contractTypeName })

  async function save(event: FormEvent) {
    event.preventDefault()
    const input = { ...form, contractNumber: form.contractNumber.trim(),
      jobTitle: nullable(form.jobTitle ?? ""), terms: nullable(form.terms ?? ""), remarks: nullable(form.remarks ?? "") }
    const validation = dateValid(input)
    if (validation) return setError(validation)
    setBusy(true); setError("")
    try { await contractsApi.save(companyId, input, item?.id); onSaved() }
    catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }
  return <Dialog title={item ? "Edit contract draft" : "New employment contract"} size="lg" onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Contract number" htmlFor="contract-number" required><Input id="contract-number" required maxLength={50} disabled={busy} value={form.contractNumber} onChange={e => set("contractNumber", e.target.value)} /></FormField>
        <FormField label="Employee / company employment" htmlFor="contract-employee" required><Select id="contract-employee" required disabled={busy} value={form.employeeId} onChange={e => setForm(previous => ({ ...previous, employeeId: e.target.value, previousContractId: null }))}><option value="">Select employee</option>{employeeOptions.map(e => <option key={e.id} value={e.id}>{e.employeeNumber} · {e.name}</option>)}</Select></FormField>
        <FormField label="Contract type" htmlFor="contract-type" required><Select id="contract-type" required disabled={busy} value={form.contractTypeId} onChange={e => set("contractTypeId", e.target.value)}><option value="">Select type</option>{typeOptions.map(t => <option key={t.id} value={t.id}>{t.name} ({t.code})</option>)}</Select></FormField>
        <FormField label="Previous contract" htmlFor="previous-contract"><Select id="previous-contract" disabled={busy} value={form.previousContractId ?? ""} onChange={e => set("previousContractId", nullable(e.target.value))}><option value="">None</option>{contracts.filter(c => c.id !== item?.id && (!form.employeeId || c.employeeId === form.employeeId)).map(c => <option key={c.id} value={c.id}>{c.contractNumber}</option>)}</Select></FormField>
        {([ ["Start date", "startDate"], ["End date", "endDate"], ["Signed date", "signedDate"], ["Probation start", "probationStartDate"], ["Probation end", "probationEndDate"] ] as const).map(([label, key]) => <FormField key={key} label={label} htmlFor={key} required={key === "startDate"}><Input id={key} type="date" required={key === "startDate"} disabled={busy} value={dateValue(form[key])} onChange={e => set(key, (key === "startDate" ? e.target.value : nullable(e.target.value)) as ContractInput[typeof key])} /></FormField>)}
        <FormField label="Contractual department" htmlFor="contract-department"><Select id="contract-department" disabled={busy} value={form.departmentId ?? ""} onChange={e => set("departmentId", nullable(e.target.value))}><option value="">None</option>{(options.departments ?? []).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></FormField>
        <FormField label="Contractual position" htmlFor="contract-position"><Select id="contract-position" disabled={busy} value={form.positionId ?? ""} onChange={e => set("positionId", nullable(e.target.value))}><option value="">None</option>{(options.positions ?? []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></FormField>
        <FormField label="Job title" htmlFor="contract-title"><Input id="contract-title" maxLength={200} disabled={busy} value={form.jobTitle ?? ""} onChange={e => set("jobTitle", nullable(e.target.value))} /></FormField>
      </div>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.isPrimary} disabled={busy} onChange={e => set("isPrimary", e.target.checked)} />Primary contract</label>
      <FormField label="Terms" htmlFor="contract-terms"><textarea id="contract-terms" className="w-full rounded-md border border-input bg-background p-2 text-sm" rows={5} maxLength={10000} disabled={busy} value={form.terms ?? ""} onChange={e => set("terms", nullable(e.target.value))} /></FormField>
      <FormField label="Remarks" htmlFor="contract-remarks"><textarea id="contract-remarks" className="w-full rounded-md border border-input bg-background p-2 text-sm" rows={3} maxLength={2000} disabled={busy} value={form.remarks ?? ""} onChange={e => set("remarks", nullable(e.target.value))} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save draft"}</Button></div>
    </form>
  </Dialog>
}

function ContractDetails({ companyId, id, canManage, options, contracts, onClose, onEdit, onChanged }: {
  companyId: string; id: string; canManage: boolean; options?: ContractOptions; contracts: Contract[]; onClose: () => void; onEdit: (item: Contract) => void; onChanged: () => void
}) {
  const client = useQueryClient()
  const detail = useQuery({ queryKey: ["contract", companyId, id], queryFn: ({ signal }) => contractsApi.get(companyId, id, signal), retry: false })
  const versions = useQuery({ queryKey: ["contract-versions", companyId, id], queryFn: ({ signal }) => contractsApi.versions(companyId, id, signal), retry: false })
  const attachments = useQuery({ queryKey: ["contract-attachments", companyId, id], queryFn: ({ signal }) => contractsApi.attachments(companyId, id, signal), retry: false })
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const item = detail.data
  function refresh() { void client.invalidateQueries({ queryKey: ["contract", companyId, id] }); void client.invalidateQueries({ queryKey: ["contract-attachments", companyId, id] }); void client.invalidateQueries({ queryKey: ["contract-versions", companyId, id] }); onChanged() }
  async function act(operation: () => Promise<unknown>) { setBusy(true); setError(""); try { await operation(); refresh(); setFile(null); setConfirmCancel(false); setDeleteId(null) } catch (cause) { setError(errorText(cause)) } finally { setBusy(false) } }
  async function download(attachment: { id: string; fileName: string }) {
    await act(async () => { const blob = await contractsApi.download(companyId, id, attachment.id); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = attachment.fileName; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000) })
  }
  return <Dialog title={item ? item.contractNumber : "Employment contract"} size="lg" onClose={onClose}>
    {detail.isPending ? <p>Loading contract…</p> : detail.error ? <Alert variant="destructive">{errorText(detail.error)}</Alert> : item && <div className="space-y-5 text-sm">
      <dl className="grid gap-3 sm:grid-cols-2">
        {([ ["Employee", `${item.employeeNumber} · ${item.employeeName}`], ["Status", item.status], ["Contract type", item.contractTypeName], ["Version", String(item.version ?? 1)], ["Start date", item.startDate], ["End date", item.endDate], ["Signed date", item.signedDate], ["Probation", item.probationStartDate && item.probationEndDate ? `${item.probationStartDate} to ${item.probationEndDate}` : null], ["Department", options?.departments?.find(d => d.id === item.departmentId)?.name ?? item.departmentName ?? item.departmentId], ["Position", options?.positions?.find(p => p.id === item.positionId)?.name ?? item.positionName ?? item.positionId], ["Job title", item.jobTitle], ["Previous contract", contracts.find(c => c.id === item.previousContractId)?.contractNumber ?? item.previousContractId], ["Primary", item.isPrimary ? "Yes" : "No"] ] as const).map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd>{value || "—"}</dd></div>)}
        {item.terms && <div className="sm:col-span-2"><dt className="text-muted-foreground">Terms</dt><dd className="whitespace-pre-wrap">{item.terms}</dd></div>}
        {(item.remarks || item.notes) && <div className="sm:col-span-2"><dt className="text-muted-foreground">Remarks</dt><dd className="whitespace-pre-wrap">{item.remarks ?? item.notes}</dd></div>}
      </dl>
      <section><h3 className="font-semibold">Versions</h3>{versions.isPending ? <p>Loading versions…</p> : versions.error ? <Alert variant="destructive">{errorText(versions.error)}</Alert> : <ul className="space-y-1">{versions.data?.map(v => <li key={v.id}>Version {v.version} · {new Date(v.recordedAtUtc).toLocaleString()}</li>)}</ul>}</section>
      <section className="space-y-2"><h3 className="font-semibold">Private attachments</h3>{attachments.isPending ? <p>Loading attachments…</p> : attachments.error ? <Alert variant="destructive">{errorText(attachments.error)}</Alert> : !attachments.data?.length ? <p>No attachments.</p> : <ul className="space-y-2">{attachments.data.map(a => <li key={a.id} className="flex flex-wrap items-center gap-2"><span>{a.fileName} ({Math.ceil(a.fileSize / 1024)} KB)</span><Button size="xs" variant="outline" disabled={busy} onClick={() => void download(a)}>Download</Button>{canManage && item.status === "Draft" && <Button size="xs" variant="destructive" disabled={busy} onClick={() => setDeleteId(a.id)}>Delete</Button>}{deleteId === a.id && <Button size="xs" disabled={busy} onClick={() => void act(() => contractsApi.deleteAttachment(companyId, item, a.id))}>Confirm delete</Button>}</li>)}</ul>}
        {canManage && item.status === "Draft" && <form className="flex flex-wrap items-center gap-2" onSubmit={e => { e.preventDefault(); if (file) void act(() => contractsApi.upload(companyId, item, file)) }}><Input aria-label="Attachment file" type="file" accept=".pdf,.jpg,.jpeg,.png,.docx" disabled={busy} onChange={e => setFile(e.target.files?.[0] ?? null)} /><Button type="submit" disabled={busy || !file}>Upload attachment</Button></form>}
      </section>
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex flex-wrap justify-end gap-2">{canManage && item.status === "Draft" && <><Button variant="outline" disabled={busy} onClick={() => onEdit(item)}>Edit draft</Button>{confirmCancel ? <Button variant="destructive" disabled={busy} onClick={() => void act(() => contractsApi.cancel(companyId, item))}>Confirm cancellation</Button> : <Button variant="destructive" disabled={busy} onClick={() => setConfirmCancel(true)}>Cancel draft</Button>}</>}<Button variant="outline" onClick={onClose}>Close</Button></div>
    </div>}
  </Dialog>
}

function CompanyContracts({ companyId }: { companyId: string }) {
  const canManage = usePermission("personnel.contracts.manage")
  const client = useQueryClient()
  const [filters, setFilters] = useState<ContractFilters>({})
  const [search, setSearch] = useState("")
  const [form, setForm] = useState<{ item?: Contract } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const invalidRange = Boolean(filters.expiresFrom && filters.expiresTo && filters.expiresFrom > filters.expiresTo)
  const list = useQuery({ queryKey: ["contracts", companyId, filters], queryFn: ({ signal }) => contractsApi.list(companyId, filters, signal), enabled: !invalidRange, retry: false })
  const options = useQuery({ queryKey: ["contract-options", companyId], queryFn: ({ signal }) => contractsApi.options(companyId, signal), retry: false })
  const rows = (list.data ?? []).filter(c => `${c.contractNumber} ${c.employeeName} ${c.employeeNumber}`.toLowerCase().includes(search.toLowerCase().trim()))
  const update = (key: keyof ContractFilters, value: string) => setFilters(previous => ({ ...previous, [key]: value || undefined }))
  function reload() { void client.invalidateQueries({ queryKey: ["contracts", companyId] }) }
  return <div className="space-y-5"><PageHeader title="Employment Contracts" description="Company employment contracts and draft records." actions={canManage && <Button onClick={() => setForm({})}><Plus size={16} /> New contract</Button>} />
    {notice && <Alert variant="success">{notice}</Alert>}
    {invalidRange && <Alert variant="destructive">Expiration start must be on or before expiration end.</Alert>}
    <DirectorySurface title="Contracts" summary={list.data ? `${rows.length} contracts` : undefined} toolbar={<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"><SearchInput label="Search contracts" value={search} onChange={setSearch} /><Select aria-label="Employee filter" value={filters.employeeId ?? ""} onChange={e => update("employeeId", e.target.value)}><option value="">All employees</option>{options.data?.employees.map(e => <option key={e.id} value={e.id}>{e.employeeNumber} · {e.name}</option>)}</Select><Select aria-label="Status filter" value={filters.status ?? ""} onChange={e => update("status", e.target.value)}><option value="">All statuses</option>{["Draft", "Cancelled", "PendingApproval", "Approved", "Active", "Rejected", "Completed", "Terminated"].map(s => <option key={s} value={s}>{s}</option>)}</Select><Input aria-label="Expires from" type="date" value={filters.expiresFrom ?? ""} onChange={e => update("expiresFrom", e.target.value)} /><Input aria-label="Expires to" type="date" value={filters.expiresTo ?? ""} onChange={e => update("expiresTo", e.target.value)} /></div>}>
      {invalidRange ? <p className="p-5 text-sm">Correct the expiration date range to view contracts.</p> : list.isPending ? <p className="p-5">Loading contracts…</p> : list.error ? <div className="p-5"><Alert variant="destructive">{errorText(list.error)}</Alert></div> : rows.length ? <DirectoryRows label="Contracts" rows={rows} columns={[{ key: "number", label: "Contract", primary: true, cell: c => <button className="text-left font-medium underline" onClick={() => setViewId(c.id)}>{c.contractNumber}</button> }, { key: "employee", label: "Employee", cell: c => `${c.employeeNumber} · ${c.employeeName}` }, { key: "type", label: "Type", cell: c => c.contractTypeName }, { key: "dates", label: "Dates", cell: c => `${c.startDate} – ${c.endDate ?? "open"}` }, { key: "status", label: "Status", cell: c => c.status }] } /> : <EmptyState icon={<FileText />} title="No contracts" description="Adjust filters or create a contract draft." />}
    </DirectorySurface>
    {form && options.isPending && <p role="status">Loading contract form…</p>}
    {form && options.data && <ContractForm key={form.item?.id ?? "new"} companyId={companyId} item={form.item} options={options.data} contracts={list.data ?? []} onClose={() => setForm(null)} onSaved={() => { setForm(null); setNotice("Contract draft saved."); reload() }} />}
    {form && options.error && <Alert variant="destructive">Unable to load contract options: {errorText(options.error)}</Alert>}
    {viewId && <ContractDetails companyId={companyId} id={viewId} canManage={canManage} options={options.data} contracts={list.data ?? []} onClose={() => setViewId(null)} onEdit={item => { setViewId(null); setForm({ item }) }} onChanged={reload} />}
  </div>
}

export default function EmploymentContractsPage() {
  const companies = useCompanyIds(); const writeCompany = useWriteCompanyId(); const generation = useCompanyGeneration()
  const companyId = companies.length === 1 ? companies[0] : writeCompany
  if (!companyId || !companies.includes(companyId)) return <div className="space-y-5"><PageHeader title="Employment Contracts" /><Alert>Select one company to view and manage employment contracts.</Alert></div>
  return <CompanyContracts key={`${companyId}:${generation}`} companyId={companyId} />
}
