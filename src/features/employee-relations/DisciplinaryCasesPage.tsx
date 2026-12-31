import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Gavel, Plus } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { getEmployees } from "@/features/organization/employees/api/employee-api"
import type { Employee } from "@/features/organization/employees/schemas/employee-schema"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { casesApi, type DisciplinaryCase } from "./cases-api"

export default function DisciplinaryCasesPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const canManage = usePermission("employee-relations.cases.manage")
  const canAssign = usePermission("employee-relations.cases.assign")
  const canConfidential = usePermission("employee-relations.cases.confidential-read")
  const client = useQueryClient()
  const [search, setSearch] = useState("")
  const [params] = useSearchParams()
  const [selectedId, setSelectedId] = useState<string | null>(params.get("case"))
  const [form, setForm] = useState<DisciplinaryCase | "new" | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const list = useQuery({
    queryKey: ["employee-relations-cases", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => casesApi.list(companyId!, undefined, signal),
  })
  const employees = useQuery({
    queryKey: ["employee-relations-case-employees", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => getEmployees(signal),
  })
  const detail = useQuery({
    queryKey: ["employee-relations-case-detail", companyId, selectedId],
    enabled: Boolean(companyId && selectedId && canConfidential),
    queryFn: ({ signal }) => casesApi.get(companyId!, selectedId!, signal),
  })

  if (!companyId) {
    return <div className="space-y-6"><PageHeader title="Disciplinary Cases" />
      <Alert>Select a company in the company selector to view disciplinary cases.</Alert></div>
  }

  const term = search.trim().toLowerCase()
  const rows = (list.data ?? []).filter(item =>
    [item.caseNumber, item.allegations, item.status, item.respondentEmployeeId].some(value =>
      value.toLowerCase().includes(term)))

  async function assign(item: DisciplinaryCase, investigatorEmployeeId: string, assignedDate: string) {
    setBusy(true); setError("")
    try {
      await casesApi.assign(companyId!, item.id, investigatorEmployeeId, assignedDate, null, null, item.rowVersion)
      await client.invalidateQueries({ queryKey: ["employee-relations-cases", companyId] })
      await detail.refetch()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to assign case.") }
    finally { setBusy(false) }
  }

  async function closeCase(item: DisciplinaryCase, remarks: string) {
    setBusy(true); setError("")
    try {
      await casesApi.status(companyId!, item.id, "Closed", null, remarks || null, item.rowVersion)
      await client.invalidateQueries({ queryKey: ["employee-relations-cases", companyId] })
      await detail.refetch()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to close case.") }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Disciplinary Cases"
        description="Manage confidential respondent proceedings, linked incidents, assignments and timelines."
        actions={canManage && <Button type="button" onClick={() => setForm("new")}><Plus /> New case</Button>} />
      {error && <Alert variant="destructive">{error}</Alert>}
      <DirectorySurface title="Cases" summary={list.data ? `${rows.length} cases` : undefined}
        toolbar={<SearchInput label="Search disciplinary cases" value={search} onChange={setSearch} />}>
        {list.isPending ? <LoadingState rows={3} className="p-5">Loading disciplinary cases…</LoadingState>
          : list.error ? <div className="p-5"><Alert variant="destructive">{list.error.message}</Alert></div>
            : rows.length ? <DirectoryRows label="Disciplinary cases" rows={rows} columns={[
              { key: "number", label: "Case", primary: true, cell: item => <button type="button" className="font-medium underline" onClick={() => setSelectedId(item.id)}>{item.caseNumber}</button> },
              { key: "respondent", label: "Respondent", cell: item => item.respondentEmployeeId },
              { key: "opened", label: "Opened", cell: item => item.openedDate },
              { key: "priority", label: "Priority", cell: item => item.priority },
              { key: "status", label: "Status", width: "9rem", cell: item => <DirectoryState active={item.status === "Resolved"} activeLabel={item.status} inactiveLabel={item.status} /> },
            ]} /> : <EmptyState icon={<Gavel />} title="No disciplinary cases" description="Create a case or adjust filters." />}
      </DirectorySurface>
      {form && <CaseForm companyId={companyId} employees={employees.data ?? []} item={form === "new" ? undefined : form}
        onClose={() => setForm(null)} onSaved={async () => {
          await client.invalidateQueries({ queryKey: ["employee-relations-cases", companyId] }); setForm(null)
        }} />}
      {detail.data && <CaseDetail item={detail.data} employees={employees.data ?? []} canAssign={canAssign} canManage={canManage}
        busy={busy} onClose={() => setSelectedId(null)} onAssign={(investigator, date) => void assign(detail.data, investigator, date)}
        onCloseCase={remarks => void closeCase(detail.data, remarks)} />}
    </div>
  )
}

function CaseForm({ companyId, employees, item, onClose, onSaved }: {
  companyId: string
  employees: Employee[]
  item?: DisciplinaryCase
  onClose: () => void
  onSaved: () => void
}) {
  const [caseNumber, setCaseNumber] = useState(item?.caseNumber ?? "")
  const [respondent, setRespondent] = useState(item?.respondentEmployeeId ?? "")
  const [openedDate, setOpenedDate] = useState(item?.openedDate ?? "")
  const [targetDate, setTargetDate] = useState(item?.targetDecisionDate ?? "")
  const [allegations, setAllegations] = useState(item?.allegations ?? "")
  const [remarks, setRemarks] = useState(item?.remarks ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!caseNumber.trim() || !respondent || !openedDate || !allegations.trim())
      return setError("Complete required case fields.")
    setBusy(true); setError("")
    try {
      await casesApi.save(companyId, {
        caseNumber: caseNumber.trim(),
        respondentEmployeeId: respondent,
        assignedInvestigatorEmployeeId: item?.assignedInvestigatorEmployeeId ?? null,
        priority: item?.priority ?? "Normal",
        allegations: allegations.trim(),
        remarks: remarks.trim() || null,
        openedDate,
        targetDecisionDate: targetDate || null,
        incidentIds: item?.incidents.map(x => x.incidentReportId) ?? null,
        rowVersion: item?.rowVersion,
      }, item?.id)
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save disciplinary case.") }
    finally { setBusy(false) }
  }
  return <Dialog title={item ? "Edit disciplinary case" : "New disciplinary case"} size="lg" onClose={onClose}>
    <form className="space-y-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Case number" htmlFor="case-number" required><Input id="case-number" required value={caseNumber} onChange={e => setCaseNumber(e.target.value)} /></FormField>
        <FormField label="Respondent employee" htmlFor="case-respondent" required>
          <SearchableSelect id="case-respondent" required className="w-full" inputClassName="h-10" value={respondent}
            onValueChange={nextValue => setRespondent(nextValue)} placeholder="Select employee"
            options={employees.map(employee => ({ value: employee.id, label: `${employee.employeeNumber} · ${employee.firstName} ${employee.lastName}` }))} />
        </FormField>
        <FormField label="Opened date" htmlFor="case-opened" required><Input id="case-opened" type="date" required value={openedDate} onChange={e => setOpenedDate(e.target.value)} /></FormField>
        <FormField label="Target decision date" htmlFor="case-target"><Input id="case-target" type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} /></FormField>
      </div>
      <FormField label="Allegations" htmlFor="case-allegations" required><Textarea id="case-allegations" required className="min-h-28" value={allegations} onChange={e => setAllegations(e.target.value)} /></FormField>
      <FormField label="Remarks" htmlFor="case-remarks"><Input id="case-remarks" value={remarks} onChange={e => setRemarks(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save case</Button></DialogActions>
    </form>
  </Dialog>
}

function CaseDetail({ item, employees, canAssign, canManage, busy, onClose, onAssign, onCloseCase }: {
  item: DisciplinaryCase
  employees: Employee[]
  canAssign: boolean
  canManage: boolean
  busy: boolean
  onClose: () => void
  onAssign: (investigatorEmployeeId: string, assignedDate: string) => void
  onCloseCase: (remarks: string) => void
}) {
  const [investigator, setInvestigator] = useState("")
  const [assignedDate, setAssignedDate] = useState("")
  const [closureRemarks, setClosureRemarks] = useState("")
  return <Dialog title={item.caseNumber} size="lg" onClose={onClose}>
    <div className="space-y-4 text-sm">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><div className="text-xs text-muted-foreground">Status</div><div>{item.status}</div></div>
        <div><div className="text-xs text-muted-foreground">Priority</div><div>{item.priority}</div></div>
        <div><div className="text-xs text-muted-foreground">Opened</div><div>{item.openedDate}</div></div>
        <div><div className="text-xs text-muted-foreground">Target decision</div><div>{item.targetDecisionDate ?? "—"}</div></div>
      </div>
      <div><div className="text-xs text-muted-foreground">Allegations</div><div>{item.allegations}</div></div>
      {canAssign && item.status !== "Closed" && item.status !== "Cancelled" && (
        <div className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-3">
          <SearchableSelect aria-label="Investigator" inputClassName="h-10" value={investigator}
            onValueChange={nextValue => setInvestigator(nextValue)} placeholder="Select investigator"
            options={employees.map(employee => ({ value: employee.id, label: `${employee.employeeNumber} · ${employee.firstName} ${employee.lastName}` }))} />
          <Input aria-label="Assignment date" type="date" value={assignedDate} onChange={e => setAssignedDate(e.target.value)} />
          <Button type="button" disabled={busy || !investigator || !assignedDate} onClick={() => onAssign(investigator, assignedDate)}>Assign</Button>
        </div>
      )}
      <div className="space-y-2">
        <div className="text-xs font-medium text-muted-foreground">Timeline</div>
        {item.history.length === 0 ? <p className="text-xs text-muted-foreground">No history recorded.</p> :
          item.history.map(history => <div key={history.id} className="rounded border border-border px-3 py-2">
            <div className="font-medium">{history.eventType}</div><div className="text-xs text-muted-foreground">{history.details} · {new Date(history.occurredAtUtc).toLocaleString()}</div>
          </div>)}
      </div>
      {canManage && item.status !== "Closed" && item.status !== "Cancelled" && (
        <div className="space-y-2">
          <FormField label="Closure remarks" htmlFor="closure-remarks"><Input id="closure-remarks" value={closureRemarks} onChange={e => setClosureRemarks(e.target.value)} /></FormField>
          <div className="flex justify-end"><Button type="button" variant="outline" disabled={busy} onClick={() => onCloseCase(closureRemarks)}>Close case</Button></div>
        </div>
      )}
      <div className="flex justify-end"><Button type="button" variant="outline" onClick={onClose}>Close</Button></div>
    </div>
  </Dialog>
}
