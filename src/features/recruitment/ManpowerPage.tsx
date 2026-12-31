import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { Pager } from "@/components/ui/pager"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useMatch } from "react-router-dom"
import { FileText, Plus } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { manpowerApi, type ManpowerDetails, type ManpowerInput, type ManpowerOptions, type ManpowerRequest, type ManpowerStatus, type Option } from "./manpower-api"

const pageSize = 50
const statusName = (status: ManpowerStatus) => status === "UnderApproval" ? "Under approval" : status
const editable = (status: ManpowerStatus) => status === "Draft" || status === "Returned"
const pending = (status: ManpowerStatus) => status === "Submitted" || status === "UnderApproval"
const nameOf = (options: Option[] | undefined, id: string) => options?.find(value => value.id === id)?.name ?? "Unavailable"

export default function ManpowerPage() {
  const mine = Boolean(useMatch("/recruitment/my-manpower"))
  const companies = useCompanyIds()
  const writeId = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const manage = usePermission("recruitment.manpower.manage")
  const company = companies.length === 1 ? companies[0] : null
  const title = mine ? "My Manpower Requests" : "Manage Manpower Requests"
  return <div className="space-y-6">
    <PageHeader title={title} />
    {company ? <ManpowerWorkspace key={`${generation}:${mine}`} company={company} mine={mine} canEdit={company === writeId && (mine || manage)} />
      : <Alert>Select one company to view manpower requests.</Alert>}
  </div>
}

function ManpowerWorkspace({ company, mine, canEdit }: { company: string; mine: boolean; canEdit: boolean }) {
  const api = manpowerApi(company, mine)
  const client = useQueryClient()
  const key = ["recruitment-manpower", company, mine]
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [editor, setEditor] = useState<ManpowerRequest | "new" | null>(null)
  const list = useQuery({ queryKey: [...key, "list", page], queryFn: ({ signal }) => api.list(page * pageSize, signal) })
  const options = useQuery({ queryKey: [...key, "options"], queryFn: ({ signal }) => api.options(signal) })

  return <>
    <DirectorySurface title="Manpower requests" toolbar={canEdit && <Button type="button" disabled={!options.isSuccess} onClick={() => setEditor("new")}><Plus /> New request</Button>}>
      {list.isPending ? <LoadingState rows={3} className="p-5">Loading requests…</LoadingState>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : list.data?.length ? <DirectoryRows rows={list.data} label="Manpower requests" columns={[
          { key: "number", label: "Request", primary: true, cell: item => <Button type="button" variant="link" onClick={() => setSelected(item.id)}>{item.number}</Button> },
          { key: "position", label: "Position", cell: item => options.data?.positions.find(x => x.departmentId === item.departmentId && x.positionId === item.positionId)?.name ?? "Unavailable" },
          { key: "headcount", label: "Headcount", cell: item => item.approvedHeadcount ?? item.requestedHeadcount },
          { key: "target", label: "Target date", cell: item => item.targetHiringDate },
          { key: "status", label: "Status", cell: item => <Badge variant="outline">{statusName(item.status)}</Badge> },
        ]} /> : <EmptyState icon={<FileText />} title="No manpower requests" />}
      {(page > 0 || list.data?.length === pageSize) && <Pager label="Manpower request pages" className="border-t border-border p-4"
        canPrevious={page > 0} canNext={list.data?.length === pageSize} onPrevious={() => setPage(page - 1)} onNext={() => setPage(page + 1)}>Page {page + 1}</Pager>}
    </DirectorySurface>
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    {selected && !editor && <RequestDetail key={selected} id={selected} api={api} queryKey={key} options={options.data}
      mine={mine} canEdit={canEdit} onClose={() => setSelected(null)} onEdit={setEditor} />}
    {editor && canEdit && options.data && <RequestForm item={editor === "new" ? undefined : editor} options={options.data} onClose={() => setEditor(null)}
      onSave={async input => {
        const result = await api.save(input, editor === "new" ? undefined : editor.summary.id)
        await client.invalidateQueries({ queryKey: key })
        setEditor(null)
        setSelected(result.summary.id)
      }} />}
  </>
}

function RequestDetail({ id, api, queryKey, options, mine, canEdit, onClose, onEdit }: {
  id: string; api: ReturnType<typeof manpowerApi>; queryKey: readonly unknown[]; options?: ManpowerOptions
  mine: boolean; canEdit: boolean; onClose: () => void; onEdit: (item: ManpowerRequest) => void
}) {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [closure, setClosure] = useState<"return" | "cancel" | null>(null)
  const [reason, setReason] = useState("")
  const [upload, setUpload] = useState<File | null>(null)
  const query = useQuery({ queryKey: [...queryKey, id], queryFn: ({ signal }) => api.get(id, signal),
    refetchInterval: state => state.state.data && pending(state.state.data.summary.status) ? 5000 : false })
  const item = query.data
  const approval = useQuery({ queryKey: [...queryKey, id, "approval", item?.approvalRequestId], enabled: Boolean(item?.approvalRequestId),
    queryFn: ({ signal }) => api.approval(id, signal), refetchInterval: item && pending(item.summary.status) ? 5000 : false })

  async function act(action: () => Promise<unknown>) {
    setBusy(true)
    setError("")
    try { await action() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to complete this action.") }
    finally {
      await client.invalidateQueries({ queryKey })
      setBusy(false)
    }
  }

  return <Dialog title={item?.summary.number ?? "Manpower request"} onClose={() => { if (!busy) onClose() }}>
    {query.isPending ? <LoadingState className="p-0">Loading request…</LoadingState> : query.error ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} /> : item && <div className="space-y-4">
      <div className="flex flex-wrap gap-2"><Badge variant="outline">{statusName(item.summary.status)}</Badge>
        {item.pendingClosure && <Badge variant="outline">{item.pendingClosure === "Returned" ? "Return pending" : "Cancellation pending"}</Badge>}</div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Requested by</dt><dd>{mine ? "You" : nameOf(options?.employees, item.summary.requesterEmployeeId)}</dd></div>
        <div><dt className="text-muted-foreground">Department</dt><dd>{nameOf(options?.departments, item.details.departmentId)}</dd></div>
        <div><dt className="text-muted-foreground">Position</dt><dd>{options?.positions.find(x => x.departmentId === item.details.departmentId && x.positionId === item.details.positionId)?.name ?? "Unavailable"}</dd></div>
        <div><dt className="text-muted-foreground">Requested headcount</dt><dd>{item.summary.requestedHeadcount}</dd></div>
        {item.summary.approvedHeadcount !== null && <div><dt className="text-muted-foreground">Approved headcount</dt><dd>{item.summary.approvedHeadcount}</dd></div>}
        <div><dt className="text-muted-foreground">Target date</dt><dd>{item.details.targetHiringDate}</dd></div>
        <div><dt className="text-muted-foreground">Employment type</dt><dd>{nameOf(options?.employmentTypes, item.details.employmentTypeId)}</dd></div>
        <div><dt className="text-muted-foreground">Reason</dt><dd>{nameOf(options?.reasons, item.details.reasonId)}</dd></div>
        <div><dt className="text-muted-foreground">Priority</dt><dd>{nameOf(options?.priorities, item.details.priorityId)}</dd></div>
        {item.details.replacementEmployeeId && <div><dt className="text-muted-foreground">Replacement employee</dt><dd>{nameOf(options?.employees, item.details.replacementEmployeeId)}</dd></div>}
        {item.compensation && <div><dt className="text-muted-foreground">Proposed compensation</dt><dd>{item.compensation.currency} {item.compensation.minimum.toLocaleString()} to {item.compensation.maximum.toLocaleString()}</dd></div>}
      </dl>
      <p className="whitespace-pre-wrap text-sm">{item.details.justification}</p>
      {item.approvalRequestId && <section className="space-y-1 text-sm">
        <h3 className="text-base font-medium">Approval progress{item.approvalWorkflowVersion ? ` · workflow v${item.approvalWorkflowVersion}` : ""}</h3>
        {approval.isPending ? <LoadingState className="p-0">Loading approval progress…</LoadingState> : approval.error ? <ErrorState className="p-4" message={approval.error.message} onRetry={() => void approval.refetch()} />
          : approval.data?.levels?.map(level => <p key={level.number}>{level.name} · {level.status} · {level.approvedTasks}/{level.totalTasks} approved</p>)}
      </section>}
      <section className="space-y-2"><h3 className="text-base font-medium">Attachments</h3>
        {item.attachments.length === 0 && <p className="text-sm text-muted-foreground">No attachments</p>}
        {item.attachments.map(file => <Button key={file.id} type="button" variant="outline" size="sm" disabled={busy}
          onClick={() => void act(async () => {
            const blob = await api.download(item, file)
            const href = URL.createObjectURL(blob)
            const link = document.createElement("a")
            link.href = href
            link.download = file.fileName
            link.click()
            setTimeout(() => URL.revokeObjectURL(href), 30000)
          })}>{file.fileName}</Button>)}
        {canEdit && editable(item.summary.status) && <form className="flex flex-wrap items-center gap-2" onSubmit={event => {
          event.preventDefault()
          const form = event.currentTarget
          if (upload) void act(async () => { await api.upload(item, upload); setUpload(null); form.reset() })
        }}>
          <Input type="file" aria-label="Supporting attachment" accept=".pdf,.png,.jpg,.jpeg,.docx" className="max-w-sm" onChange={event => setUpload(event.target.files?.[0] ?? null)} disabled={busy} />
          <Button type="submit" variant="outline" disabled={!upload || busy}>Upload</Button>
        </form>}
      </section>
      <section className="space-y-2"><h3 className="text-base font-medium">Request history</h3>
        <ol className="space-y-2 text-sm">{item.history.map((entry, index) => <li key={`${entry.occurredAtUtc}:${index}`}>
          <span className="font-medium">{entry.action} · {statusName(entry.status)}</span><br />
          <span className="text-muted-foreground">{new Date(entry.occurredAtUtc).toLocaleString()}</span>
          {entry.note && <p className="whitespace-pre-wrap">{entry.note}</p>}
        </li>)}</ol>
      </section>
      {closure && <form className="space-y-2" onSubmit={event => {
        event.preventDefault()
        void act(async () => { await api.command(item, closure, reason); setClosure(null); setReason("") })
      }}>
        <FormField label={closure === "return" ? "Reason for return" : "Reason for cancellation"} htmlFor="manpower-closure" required>
          <Input id="manpower-closure" value={reason} required maxLength={500} onChange={event => setReason(event.target.value)} />
        </FormField>
        <Button type="submit" disabled={busy}>{closure === "return" ? "Return for correction" : "Cancel request"}</Button>{" "}
        <Button type="button" variant="outline" disabled={busy} onClick={() => setClosure(null)}>Back</Button>
      </form>}
      {error && <Alert variant="destructive">{error}</Alert>}
      {canEdit && !closure && !item.pendingClosure && <div className="flex flex-wrap gap-2">
        {editable(item.summary.status) && <>
          <Button type="button" variant="outline" disabled={busy || !options} onClick={() => onEdit(item)}>Edit</Button>
          <Button type="button" disabled={busy} onClick={() => void act(() => api.command(item, "submit"))}>Submit for approval</Button>
        </>}
        {!mine && pending(item.summary.status) && <Button type="button" variant="outline" disabled={busy} onClick={() => setClosure("return")}>Return</Button>}
        {(pending(item.summary.status) || editable(item.summary.status)) && <Button type="button" variant="outline" disabled={busy} onClick={() => setClosure("cancel")}>Cancel request</Button>}
      </div>}
    </div>}
  </Dialog>
}

function RequestForm({ item, options, onClose, onSave }: { item?: ManpowerRequest; options: ManpowerOptions; onClose: () => void;
  onSave: (input: ManpowerInput) => Promise<void> }) {
  const formId = useId()
  const [draft, setDraft] = useState<ManpowerDetails>(item?.details ?? {
    departmentId: options.departments.length === 1 ? options.departments[0].id : "", positionId: "", employmentTypeId: "", reasonId: "",
    priorityId: "", replacementEmployeeId: null, justification: "", headcount: 1, targetHiringDate: options.today,
  })
  const [minimum, setMinimum] = useState(item?.compensation?.minimum.toString() ?? "")
  const [maximum, setMaximum] = useState(item?.compensation?.maximum.toString() ?? "")
  const [currency, setCurrency] = useState(item?.compensation?.currency ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const positions = options.positions.filter(x => x.departmentId === draft.departmentId).map(x => ({ id: x.positionId, name: x.name }))
  const employees = options.employees.filter(x => x.departmentId === draft.departmentId && x.positionId === draft.positionId)

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    const hasCompensation = options.canEditCompensation && (minimum !== "" || maximum !== "" || currency !== "")
    try {
      if (hasCompensation && (minimum === "" || maximum === "" || !currency.trim())) throw new Error("Enter both amounts and the currency.")
      await onSave({ details: draft, rowVersion: item?.rowVersion,
        clearCompensation: options.canEditCompensation && !hasCompensation && Boolean(item?.compensation),
        compensation: hasCompensation ? { minimum: Number(minimum), maximum: Number(maximum), currency } : undefined })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save the request.") }
    finally { setBusy(false) }
  }

  return <Dialog title={item ? "Edit manpower request" : "New manpower request"} onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={save} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Choice label="Department" id={`${formId}-dept`} values={options.departments} value={draft.departmentId}
            change={departmentId => setDraft({ ...draft, departmentId, positionId: "", replacementEmployeeId: null })} />
          <Choice label="Position" id={`${formId}-position`} values={positions} value={draft.positionId}
            change={positionId => setDraft({ ...draft, positionId, replacementEmployeeId: null })} />
          <Choice label="Employment type" id={`${formId}-type`} values={options.employmentTypes} value={draft.employmentTypeId}
            change={employmentTypeId => setDraft({ ...draft, employmentTypeId })} />
          <Choice label="Reason" id={`${formId}-reason`} values={options.reasons} value={draft.reasonId}
            change={reasonId => setDraft({ ...draft, reasonId })} />
          <Choice label="Priority" id={`${formId}-priority`} values={options.priorities} value={draft.priorityId}
            change={priorityId => setDraft({ ...draft, priorityId })} />
          <Choice label="Replacement employee" id={`${formId}-replacement`} values={employees} value={draft.replacementEmployeeId ?? ""} optional
            change={value => setDraft({ ...draft, replacementEmployeeId: value || null })} />
          <FormField label="Requested headcount" htmlFor={`${formId}-count`} required><Input id={`${formId}-count`} type="number" min={1} max={1000}
            required value={draft.headcount} onChange={event => setDraft({ ...draft, headcount: Number(event.target.value) })} /></FormField>
          <FormField label="Target hiring date" htmlFor={`${formId}-target`} required><Input id={`${formId}-target`} type="date"
            required value={draft.targetHiringDate} onChange={event => setDraft({ ...draft, targetHiringDate: event.target.value })} /></FormField>
        </div>
        <FormField label="Hiring justification" htmlFor={`${formId}-justification`} required>
          <Textarea id={`${formId}-justification`} className="min-h-24" required
            maxLength={3000} value={draft.justification} onChange={event => setDraft({ ...draft, justification: event.target.value })} />
        </FormField>
        {options.canEditCompensation && <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Minimum compensation" htmlFor={`${formId}-min`}><Input id={`${formId}-min`} type="number" min={0} step="0.01" value={minimum} onChange={event => setMinimum(event.target.value)} /></FormField>
          <FormField label="Maximum compensation" htmlFor={`${formId}-max`}><Input id={`${formId}-max`} type="number" min={0} step="0.01" value={maximum} onChange={event => setMaximum(event.target.value)} /></FormField>
          <FormField label="Currency code" htmlFor={`${formId}-currency`}><Input id={`${formId}-currency`} maxLength={3} value={currency} onChange={event => setCurrency(event.target.value)} /></FormField>
        </div>}
      </fieldset>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save request"}</Button>
      </DialogActions>
    </form>
  </Dialog>
}

function Choice({ label, id, values, value, optional, change }: {
  label: string; id: string; values: Option[]; value: string; optional?: boolean; change: (value: string) => void
}) {
  return <FormField label={label} htmlFor={id} required={!optional}>
    <SearchableSelect id={id} value={value} required={!optional} onValueChange={nextValue => change(nextValue)}
      placeholder={optional ? "None" : "Select"}
      options={[
        ...(value && !values.some(option => option.id === value) ? [{ value: value, label: "Unavailable", disabled: true }] : []),
        ...values.map(option => ({ value: option.id, label: option.name })),
      ]} />
  </FormField>
}
