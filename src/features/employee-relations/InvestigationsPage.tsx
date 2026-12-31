import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { Search } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { getEmployees } from "@/features/organization/employees/api/employee-api"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { investigationsApi } from "./investigations-api"

export default function InvestigationsPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const canManage = usePermission("employee-relations.investigations.manage")
  const [form, setForm] = useState(false)
  const employees = useQuery({
    queryKey: ["employee-relations-investigation-employees", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => getEmployees(signal),
  })
  const list = useQuery({
    queryKey: ["employee-relations-investigations", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => investigationsApi.list(companyId!, signal),
  })

  if (!companyId) {
    return <div className="space-y-6"><PageHeader title="Investigations" />
      <Alert>Select a company in the company selector to view investigations.</Alert></div>
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Investigations" description="Manage investigator assignments, interviews, findings and evidence."
        actions={canManage && <Button type="button" onClick={() => setForm(true)}>New investigation</Button>} />
      <DirectorySurface title="Investigation Records">
        {list.isPending ? <LoadingState rows={3} className="p-5">Loading investigations…</LoadingState>
          : list.error ? <div className="p-5"><Alert variant="destructive">{list.error.message}</Alert></div>
            : (list.data ?? []).length ? <DirectoryRows label="Investigations" rows={list.data ?? []} columns={[
              { key: "case", label: "Case", primary: true, cell: item => item.caseId },
              { key: "scope", label: "Scope", cell: item => item.scope },
              { key: "started", label: "Started", cell: item => item.startedDate },
              { key: "completed", label: "Completed", cell: item => item.completedDate ?? "Ongoing" },
            ]} /> : <EmptyState icon={<Search />} title="No investigations" description="Create an investigation for a disciplinary case." />}
      </DirectorySurface>
      {form && <InvestigationForm companyId={companyId} employees={employees.data ?? []} onClose={() => setForm(false)} onSaved={() => setForm(false)} />}
    </div>
  )
}

function InvestigationForm({ companyId, employees, onClose, onSaved }: {
  companyId: string
  employees: { id: string; employeeNumber: string; firstName: string; lastName: string }[]
  onClose: () => void
  onSaved: () => void
}) {
  const [caseId, setCaseId] = useState("")
  const [investigator, setInvestigator] = useState("")
  const [scope, setScope] = useState("")
  const [startedDate, setStartedDate] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!caseId || !investigator || !scope.trim() || !startedDate) return setError("Complete required investigation fields.")
    setBusy(true); setError("")
    try {
      await investigationsApi.save(companyId, {
        caseId, investigatorEmployeeId: investigator, scope: scope.trim(),
        interviewNotes: null, summary: null, recommendation: null,
        startedDate, completedDate: null,
      })
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save investigation.") }
    finally { setBusy(false) }
  }
  return <Dialog title="New investigation" onClose={onClose}>
    <form className="space-y-4" onSubmit={save}>
      <FormField label="Case ID" htmlFor="investigation-case" required><Input id="investigation-case" required value={caseId} onChange={e => setCaseId(e.target.value)} /></FormField>
      <FormField label="Investigator" htmlFor="investigator" required>
        <SearchableSelect id="investigator" required className="w-full" inputClassName="h-10" value={investigator}
          onValueChange={nextValue => setInvestigator(nextValue)} placeholder="Select investigator"
          options={employees.map(employee => ({ value: employee.id, label: `${employee.employeeNumber} · ${employee.firstName} ${employee.lastName}` }))} />
      </FormField>
      <FormField label="Scope" htmlFor="investigation-scope" required><Input id="investigation-scope" required value={scope} onChange={e => setScope(e.target.value)} /></FormField>
      <FormField label="Started date" htmlFor="investigation-started" required><Input id="investigation-started" type="date" required value={startedDate} onChange={e => setStartedDate(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save investigation</Button></DialogActions>
    </form>
  </Dialog>
}
