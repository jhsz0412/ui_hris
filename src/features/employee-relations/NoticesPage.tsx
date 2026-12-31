import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { MailWarning, Plus } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { getEmployees } from "@/features/organization/employees/api/employee-api"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { noticesApi, type Notice } from "./notices-api"

export default function NoticesPage({ my = false }: { my?: boolean }) {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const canManage = usePermission("employee-relations.notices.manage")
  const canIssue = usePermission("employee-relations.notices.issue")
  const client = useQueryClient()
  const [search, setSearch] = useState("")
  const [form, setForm] = useState<"new" | null>(null)
  const [selected, setSelected] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const employees = useQuery({
    queryKey: ["employee-relations-notice-employees", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => getEmployees(signal),
  })
  const notices = useQuery({
    queryKey: [my ? "employee-relations-my-notices" : "employee-relations-notices", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => my ? noticesApi.my(companyId!, signal) : noticesApi.list(companyId!, signal),
  })

  if (!companyId) {
    return <div className="space-y-6"><PageHeader title={my ? "My Notices" : "Notice to Explain"} />
      <Alert>Select a company in the company selector to view notices.</Alert></div>
  }

  const term = search.trim().toLowerCase()
  const rows = (notices.data ?? []).filter(item =>
    [item.noticeNumber, item.allegations, item.status].some(value => value.toLowerCase().includes(term)))

  async function issue(item: Notice) {
    setBusy(true); setError("")
    try {
      await noticesApi.issue(companyId!, item.id, item.rowVersion)
      await client.invalidateQueries({ queryKey: [my ? "employee-relations-my-notices" : "employee-relations-notices", companyId] })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to issue notice.") }
    finally { setBusy(false) }
  }

  async function submit(item: Notice) {
    setBusy(true); setError("")
    try {
      await noticesApi.submit(companyId!, item.id, item.rowVersion)
      await client.invalidateQueries({ queryKey: [my ? "employee-relations-my-notices" : "employee-relations-notices", companyId] })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to submit notice approval.") }
    finally { setBusy(false) }
  }

  async function service(item: Notice, serviceDate: string, serviceMethod: string) {
    setBusy(true); setError("")
    try {
      await noticesApi.service(companyId!, item.id, serviceDate, serviceMethod, null, item.rowVersion)
      await client.invalidateQueries({ queryKey: [my ? "employee-relations-my-notices" : "employee-relations-notices", companyId] })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to confirm service.") }
    finally { setBusy(false) }
  }

  async function explanation(item: Notice, text: string) {
    setBusy(true); setError("")
    try {
      await noticesApi.explanation(companyId!, item.id, text, item.rowVersion)
      await client.invalidateQueries({ queryKey: [my ? "employee-relations-my-notices" : "employee-relations-notices", companyId] })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to submit explanation.") }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={my ? "My Notices" : "Notice to Explain"}
        description={my ? "Review released notices and submit your explanation." : "Manage Notice to Explain issuance, service and employee responses."}
        actions={!my && canManage && <Button type="button" onClick={() => setForm("new")}><Plus /> New notice</Button>} />
      {error && <Alert variant="destructive">{error}</Alert>}
      <DirectorySurface title={my ? "Released Notices" : "Notice to Explain"} summary={notices.data ? `${rows.length} notices` : undefined}
        toolbar={<SearchInput label="Search notices" value={search} onChange={setSearch} />}>
        {notices.isPending ? <LoadingState rows={3} className="p-5">Loading notices…</LoadingState>
          : notices.error ? <div className="p-5"><Alert variant="destructive">{notices.error.message}</Alert></div>
            : rows.length ? <DirectoryRows label="Notices" rows={rows} columns={[
              { key: "number", label: "Notice", primary: true, cell: item => <button type="button" className="font-medium underline" onClick={() => setSelected(item)}>{item.noticeNumber}</button> },
              { key: "respondent", label: "Respondent", cell: item => item.respondentEmployeeId },
              { key: "deadline", label: "Response deadline", cell: item => item.responseDeadline },
              { key: "status", label: "Status", width: "9rem", cell: item => item.status },
            ]} /> : <EmptyState icon={<MailWarning />} title="No notices" description="No notices match the current scope." />}
      </DirectorySurface>
      {form && <NoticeForm companyId={companyId} employees={employees.data ?? []} onClose={() => setForm(null)} onSaved={async () => {
        await client.invalidateQueries({ queryKey: ["employee-relations-notices", companyId] }); setForm(null)
      }} />}
      {selected && <NoticeDetail notice={selected} my={my} canIssue={canIssue} busy={busy}
        onClose={() => setSelected(null)} onIssue={() => void issue(selected)}
        onSubmit={() => void submit(selected)}
        onService={(date, method) => void service(selected, date, method)}
        onExplanation={text => void explanation(selected, text)} />}
    </div>
  )
}

function NoticeForm({ companyId, employees, onClose, onSaved }: {
  companyId: string
  employees: { id: string; employeeNumber: string; firstName: string; lastName: string }[]
  onClose: () => void
  onSaved: () => void
}) {
  const [noticeNumber, setNoticeNumber] = useState("")
  const [caseId, setCaseId] = useState("")
  const [respondent, setRespondent] = useState("")
  const [issuanceDate, setIssuanceDate] = useState("")
  const [allegations, setAllegations] = useState("")
  const [instructions, setInstructions] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!noticeNumber.trim() || !caseId || !respondent || !issuanceDate || !allegations.trim() || !instructions.trim())
      return setError("Complete required notice fields.")
    setBusy(true); setError("")
    try {
      await noticesApi.save(companyId, {
        noticeNumber: noticeNumber.trim(), caseId, respondentEmployeeId: respondent,
        allegations: allegations.trim(), instructions: instructions.trim(), issuanceDate, responseDays: 5,
      })
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save notice.") }
    finally { setBusy(false) }
  }
  return <Dialog title="New Notice to Explain" size="lg" onClose={onClose}>
    <form className="space-y-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Notice number" htmlFor="nte-number" required><Input id="nte-number" required value={noticeNumber} onChange={e => setNoticeNumber(e.target.value)} /></FormField>
        <FormField label="Case ID" htmlFor="nte-case" required><Input id="nte-case" required value={caseId} onChange={e => setCaseId(e.target.value)} /></FormField>
        <FormField label="Respondent" htmlFor="nte-respondent" required>
          <SearchableSelect id="nte-respondent" required className="w-full" inputClassName="h-10" value={respondent}
            onValueChange={nextValue => setRespondent(nextValue)} placeholder="Select employee"
            options={employees.map(employee => ({ value: employee.id, label: `${employee.employeeNumber} · ${employee.firstName} ${employee.lastName}` }))} />
        </FormField>
        <FormField label="Issuance date" htmlFor="nte-issued" required><Input id="nte-issued" type="date" required value={issuanceDate} onChange={e => setIssuanceDate(e.target.value)} /></FormField>
      </div>
      <FormField label="Allegations" htmlFor="nte-allegations" required><Textarea id="nte-allegations" required className="min-h-24" value={allegations} onChange={e => setAllegations(e.target.value)} /></FormField>
      <FormField label="Instructions" htmlFor="nte-instructions" required><Textarea id="nte-instructions" required className="min-h-24" value={instructions} onChange={e => setInstructions(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save draft</Button></DialogActions>
    </form>
  </Dialog>
}

function NoticeDetail({ notice, my, canIssue, busy, onClose, onIssue, onSubmit, onService, onExplanation }: {
  notice: Notice
  my: boolean
  canIssue: boolean
  busy: boolean
  onClose: () => void
  onIssue: () => void
  onSubmit: () => void
  onService: (date: string, method: string) => void
  onExplanation: (text: string) => void
}) {
  const [serviceDate, setServiceDate] = useState("")
  const [serviceMethod, setServiceMethod] = useState("Personal")
  const [text, setText] = useState("")
  return <Dialog title={notice.noticeNumber} size="lg" onClose={onClose}>
    <div className="space-y-4 text-sm">
      <div><div className="text-xs text-muted-foreground">Status</div><div>{notice.status}</div></div>
      <div><div className="text-xs text-muted-foreground">Response deadline</div><div>{notice.responseDeadline}</div></div>
      <div><div className="text-xs text-muted-foreground">Allegations</div><div>{notice.allegations}</div></div>
      <div><div className="text-xs text-muted-foreground">Instructions</div><div>{notice.instructions}</div></div>
      {canIssue && notice.status === "Draft" && <Button type="button" disabled={busy} onClick={onSubmit}>Submit for approval</Button>}
      {canIssue && notice.status === "Authorized" && <Button type="button" disabled={busy} onClick={onIssue}>Issue notice</Button>}
      {canIssue && notice.status === "Issued" && (
        <div className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-3">
          <Input type="date" aria-label="Service date" value={serviceDate} onChange={e => setServiceDate(e.target.value)} />
          <Input aria-label="Service method" value={serviceMethod} onChange={e => setServiceMethod(e.target.value)} />
          <Button type="button" disabled={busy || !serviceDate} onClick={() => onService(serviceDate, serviceMethod)}>Confirm service</Button>
        </div>
      )}
      {my && ["Issued", "Served", "Acknowledged", "ExtensionGranted"].includes(notice.status) && (
        <div className="space-y-3">
          <FormField label="Employee explanation" htmlFor="notice-explanation"><Textarea id="notice-explanation" className="min-h-32" value={text} onChange={e => setText(e.target.value)} /></FormField>
          <div className="flex justify-end"><Button type="button" disabled={busy || !text.trim()} onClick={() => onExplanation(text)}>Submit explanation</Button></div>
        </div>
      )}
      <div className="flex justify-end"><Button type="button" variant="outline" onClick={onClose}>Close</Button></div>
    </div>
  </Dialog>
}
