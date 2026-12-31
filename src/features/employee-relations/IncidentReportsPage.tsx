import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, ShieldAlert } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { getEmployees } from "@/features/organization/employees/api/employee-api"
import type { Employee } from "@/features/organization/employees/schemas/employee-schema"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { incidentsApi, type IncidentReport, type IncidentStatus } from "./incidents-api"

export default function IncidentReportsPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const canManage = usePermission("employee-relations.incidents.manage")
  const canAssess = usePermission("employee-relations.incidents.assess")
  const client = useQueryClient()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState<IncidentStatus | "">("")
  const [form, setForm] = useState<IncidentReport | "new" | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const list = useQuery({
    queryKey: ["employee-relations-incidents", companyId, status],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => incidentsApi.list(companyId!, status || undefined, signal),
  })
  const employees = useQuery({
    queryKey: ["employee-relations-incident-employees", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => getEmployees(signal),
  })
  const detail = useQuery({
    queryKey: ["employee-relations-incident-detail", companyId, selectedId],
    enabled: Boolean(companyId && selectedId),
    queryFn: ({ signal }) => incidentsApi.get(companyId!, selectedId!, signal),
  })

  if (!companyId) {
    return <div className="space-y-6"><PageHeader title="Incident Reports" />
      <Alert>Select a company in the company selector to view incident reports.</Alert></div>
  }

  const term = search.trim().toLowerCase()
  const rows = (list.data ?? []).filter(item =>
    [item.reportNumber, item.location, item.description, item.status].some(value =>
      value.toLowerCase().includes(term)))

  async function submit(report: IncidentReport) {
    setBusy(true); setError("")
    try {
      await incidentsApi.submit(companyId!, report.id, report.rowVersion)
      await client.invalidateQueries({ queryKey: ["employee-relations-incidents", companyId] })
      await detail.refetch()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to submit report.") }
    finally { setBusy(false) }
  }

  async function assess(report: IncidentReport, nextStatus: "UnderReview" | "Accepted" | "Dismissed",
    assessmentRemarks: string, dismissalReason: string) {
    setBusy(true); setError("")
    try {
      await incidentsApi.assess(companyId!, report.id, nextStatus,
        assessmentRemarks || null, nextStatus === "Dismissed" ? dismissalReason : null, report.rowVersion)
      await client.invalidateQueries({ queryKey: ["employee-relations-incidents", companyId] })
      await detail.refetch()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to assess report.") }
    finally { setBusy(false) }
  }

  async function upload(report: IncidentReport, file: File | undefined) {
    if (!file) return
    setBusy(true); setError("")
    try {
      await incidentsApi.upload(companyId!, report.id, file, report.rowVersion)
      await detail.refetch()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to upload attachment.") }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Incident Reports"
        description="Create reports, manage participants and witnesses, attach evidence, and track assessment status."
        actions={canManage && <Button type="button" onClick={() => setForm("new")}><Plus /> New report</Button>} />
      {error && <Alert variant="destructive">{error}</Alert>}
      <DirectorySurface title="Incident Reports" summary={list.data ? `${rows.length} reports` : undefined}
        toolbar={
          <div className="grid gap-3 sm:grid-cols-2">
            <SearchInput label="Search incident reports" value={search} onChange={setSearch} />
            <Select aria-label="Filter incident status" value={status} onChange={event => setStatus(event.target.value as IncidentStatus | "")}>
              <option value="">All statuses</option>
              {["Draft", "Submitted", "UnderReview", "Accepted", "Dismissed", "ConvertedToCase"].map(value =>
                <option key={value} value={value}>{value}</option>)}
            </Select>
          </div>
        }>
        {list.isPending ? <LoadingState rows={3} className="p-5">Loading incident reports…</LoadingState>
          : list.error ? <div className="p-5"><Alert variant="destructive">{list.error.message}</Alert></div>
            : rows.length ? <DirectoryRows label="Incident reports" rows={rows} columns={[
              { key: "number", label: "Report", primary: true, cell: item => <button type="button" className="font-medium underline" onClick={() => setSelectedId(item.id)}>{item.reportNumber}</button> },
              { key: "location", label: "Location", cell: item => item.location },
              { key: "date", label: "Incident date", cell: item => new Date(item.incidentAtUtc).toLocaleString() },
              { key: "status", label: "Status", width: "8rem", cell: item => <DirectoryState active={item.status === "Accepted"} activeLabel={item.status} inactiveLabel={item.status} /> },
            ]} /> : <EmptyState icon={<ShieldAlert />} title="No incident reports" description="Create a report or adjust filters." />}
      </DirectorySurface>
      {form && <IncidentForm companyId={companyId} employees={employees.data ?? []} item={form === "new" ? undefined : form}
        onClose={() => setForm(null)} onSaved={async () => {
          await client.invalidateQueries({ queryKey: ["employee-relations-incidents", companyId] }); setForm(null)
        }} />}
      {detail.data && <IncidentDetail report={detail.data} canManage={canManage} canAssess={canAssess}
        busy={busy} onClose={() => setSelectedId(null)} onSubmit={() => void submit(detail.data)}
        onAssess={(next, remarks, reason) => void assess(detail.data, next, remarks, reason)}
        onUpload={file => void upload(detail.data, file)}
        onRemoveAttachment={async attachmentId => {
          setBusy(true); setError("")
          try {
            await incidentsApi.remove(companyId!, detail.data.id, attachmentId, detail.data.rowVersion)
            await detail.refetch()
          } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to remove attachment.") }
          finally { setBusy(false) }
        }} />}
    </div>
  )
}

function IncidentForm({ companyId, employees, item, onClose, onSaved }: {
  companyId: string
  employees: Employee[]
  item?: IncidentReport
  onClose: () => void
  onSaved: () => void
}) {
  const [reportNumber, setReportNumber] = useState(item?.reportNumber ?? "")
  const [reporterEmployeeId, setReporterEmployeeId] = useState(item?.reporterEmployeeId ?? "")
  const [incidentAt, setIncidentAt] = useState(item?.incidentAtUtc ? item.incidentAtUtc.slice(0, 16) : "")
  const [location, setLocation] = useState(item?.location ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [alleged, setAlleged] = useState(item?.allegedViolations ?? "")
  const [remarks, setRemarks] = useState(item?.remarks ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!reportNumber.trim() || !reporterEmployeeId || !incidentAt || !location.trim() || !description.trim())
      return setError("Complete required incident fields.")
    setBusy(true); setError("")
    try {
      await incidentsApi.save(companyId, {
        reportNumber: reportNumber.trim(),
        reporterEmployeeId,
        incidentTypeId: item?.incidentTypeId ?? null,
        incidentAtUtc: new Date(incidentAt).toISOString(),
        location: location.trim(),
        description: description.trim(),
        allegedViolations: alleged.trim() || null,
        evidenceRemarks: null,
        remarks: remarks.trim() || null,
        participants: item?.participants.map(p => ({ employeeId: p.employeeId, role: p.role, remarks: p.remarks })) ?? [],
        witnesses: item?.witnesses.map(w => ({ employeeId: w.employeeId, name: w.name, contactDetails: w.contactDetails, remarks: w.remarks })) ?? [],
        rowVersion: item?.rowVersion,
      }, item?.id)
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save incident report.") }
    finally { setBusy(false) }
  }

  return <Dialog title={item ? "Edit incident report" : "New incident report"} size="lg" onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Report number" htmlFor="incident-number" required><Input id="incident-number" required value={reportNumber} onChange={e => setReportNumber(e.target.value)} /></FormField>
        <FormField label="Reporter employee" htmlFor="incident-reporter" required>
          <SearchableSelect id="incident-reporter" required value={reporterEmployeeId}
            onValueChange={nextValue => setReporterEmployeeId(nextValue)} placeholder="Select employee"
            options={employees.map(employee => ({ value: employee.id, label: `${employee.employeeNumber} · ${employee.firstName} ${employee.lastName}` }))} />
        </FormField>
        <FormField label="Incident date and time" htmlFor="incident-date" required><Input id="incident-date" type="datetime-local" required value={incidentAt} onChange={e => setIncidentAt(e.target.value)} /></FormField>
        <FormField label="Location" htmlFor="incident-location" required><Input id="incident-location" required value={location} onChange={e => setLocation(e.target.value)} /></FormField>
      </div>
      <FormField label="Description" htmlFor="incident-description" required><Textarea id="incident-description" required className="min-h-28" value={description} onChange={e => setDescription(e.target.value)} /></FormField>
      <FormField label="Alleged violations" htmlFor="incident-alleged"><Textarea id="incident-alleged" value={alleged} onChange={e => setAlleged(e.target.value)} /></FormField>
      <FormField label="Remarks" htmlFor="incident-remarks"><Input id="incident-remarks" value={remarks} onChange={e => setRemarks(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save draft"}</Button></DialogActions>
    </form>
  </Dialog>
}

function IncidentDetail({ report, canManage, canAssess, busy, onClose, onSubmit, onAssess, onUpload, onRemoveAttachment }: {
  report: IncidentReport
  canManage: boolean
  canAssess: boolean
  busy: boolean
  onClose: () => void
  onSubmit: () => void
  onAssess: (status: "UnderReview" | "Accepted" | "Dismissed", remarks: string, reason: string) => void
  onUpload: (file: File | undefined) => void
  onRemoveAttachment: (attachmentId: string) => void
}) {
  const [remarks, setRemarks] = useState("")
  const [reason, setReason] = useState("")
  return <Dialog title={report.reportNumber} size="lg" onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><div className="text-xs text-muted-foreground">Status</div><div>{report.status}</div></div>
        <div><div className="text-xs text-muted-foreground">Incident date</div><div>{new Date(report.incidentAtUtc).toLocaleString()}</div></div>
        <div><div className="text-xs text-muted-foreground">Location</div><div>{report.location}</div></div>
        <div><div className="text-xs text-muted-foreground">Reporter</div><div>{report.reporterEmployeeId}</div></div>
      </div>
      <div><div className="text-xs text-muted-foreground">Description</div><div>{report.description}</div></div>
      {report.allegedViolations && <div><div className="text-xs text-muted-foreground">Alleged violations</div><div>{report.allegedViolations}</div></div>}
      {report.assessmentRemarks && <Alert>{report.assessmentRemarks}</Alert>}
      {report.dismissalReason && <Alert variant="destructive">Dismissal: {report.dismissalReason}</Alert>}
      <div className="space-y-2">
        <div className="text-xs font-medium text-muted-foreground">Confidential attachments</div>
        {report.attachments.length === 0 ? <p className="text-xs text-muted-foreground">No attachments.</p> :
          report.attachments.map(attachment => <div key={attachment.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
            <span>{attachment.fileName}</span>
            {canManage && ["Draft", "Submitted", "UnderReview"].includes(report.status) &&
              <Button size="sm" variant="outline" disabled={busy} onClick={() => onRemoveAttachment(attachment.id)}>Remove</Button>}
          </div>)}
        {canManage && ["Draft", "Submitted", "UnderReview"].includes(report.status) &&
          <label className="cursor-pointer text-xs text-primary underline">Upload evidence
            <input type="file" className="hidden" disabled={busy} onChange={e => onUpload(e.target.files?.[0])} />
          </label>}
      </div>
      {canAssess && ["Submitted", "UnderReview"].includes(report.status) && (
        <div className="space-y-3 rounded-md border border-border p-3">
          <FormField label="Assessment remarks" htmlFor="assessment-remarks"><Input id="assessment-remarks" value={remarks} onChange={e => setRemarks(e.target.value)} /></FormField>
          <FormField label="Dismissal reason" htmlFor="dismissal-reason"><Input id="dismissal-reason" value={reason} onChange={e => setReason(e.target.value)} /></FormField>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onAssess("UnderReview", remarks, reason)}>Mark under review</Button>
            <Button size="sm" disabled={busy} onClick={() => onAssess("Accepted", remarks, reason)}>Accept</Button>
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => onAssess("Dismissed", remarks, reason)}>Dismiss</Button>
          </div>
        </div>
      )}
      <DialogActions>
        {canManage && report.status === "Draft" && <Button type="button" disabled={busy} onClick={onSubmit}>Submit report</Button>}
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button>
      </DialogActions>
    </div>
  </Dialog>
}
