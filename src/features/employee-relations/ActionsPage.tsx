import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { BadgeAlert } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { actionsApi, type DisciplinaryAction } from "./actions-api"

export default function ActionsPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const canManage = usePermission("employee-relations.actions.manage")
  const canExecute = usePermission("employee-relations.actions.execute")
  const [form, setForm] = useState(false)
  const [selected, setSelected] = useState<DisciplinaryAction | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const list = useQuery({
    queryKey: ["employee-relations-actions", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => actionsApi.list(companyId!, signal),
  })
  if (!companyId) return <div className="space-y-6"><PageHeader title="Disciplinary Actions" /><Alert>Select a company to view actions.</Alert></div>

  async function execute(item: DisciplinaryAction, status: "Scheduled" | "Executed" | "Failed" | "Cancelled", notes: string) {
    setBusy(true); setError("")
    try { await actionsApi.execute(companyId!, item.id, status, notes || null, item.rowVersion); await list.refetch() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update disciplinary action.") }
    finally { setBusy(false) }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Disciplinary Actions" description="Manage approved action records and execution tracking."
        actions={canManage && <Button type="button" onClick={() => setForm(true)}>New action</Button>} />
      {error && <Alert variant="destructive">{error}</Alert>}
      <DirectorySurface title="Actions">
        {list.isPending ? <LoadingState rows={3} className="p-5">Loading actions…</LoadingState>
          : list.error ? <div className="p-5"><Alert variant="destructive">{list.error.message}</Alert></div>
            : (list.data ?? []).length ? <DirectoryRows label="Disciplinary actions" rows={list.data ?? []} columns={[
              { key: "number", label: "Action", primary: true, cell: item => <button type="button" className="font-medium underline" onClick={() => setSelected(item)}>{item.actionNumber}</button> },
              { key: "employee", label: "Employee", cell: item => item.employeeId },
              { key: "effective", label: "Effective", cell: item => item.effectiveDate },
              { key: "status", label: "Status", width: "9rem", cell: item => item.status },
            ]} /> : <EmptyState icon={<BadgeAlert />} title="No disciplinary actions" description="Create an action record." />}
      </DirectorySurface>
      {form && <ActionForm companyId={companyId} onClose={() => setForm(false)} onSaved={() => { setForm(false); void list.refetch() }} />}
      {selected && <ActionDetail item={selected} canExecute={canExecute} busy={busy} onClose={() => setSelected(null)}
        onExecute={(status, notes) => void execute(selected, status, notes)} />}
    </div>
  )
}

function ActionForm({ companyId, onClose, onSaved }: { companyId: string; onClose: () => void; onSaved: () => void }) {
  const [actionNumber, setActionNumber] = useState("")
  const [caseId, setCaseId] = useState("")
  const [decisionId, setDecisionId] = useState("")
  const [employeeId, setEmployeeId] = useState("")
  const [actionTypeId, setActionTypeId] = useState("")
  const [reason, setReason] = useState("")
  const [effectiveDate, setEffectiveDate] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!actionNumber.trim() || !caseId || !decisionId || !employeeId || !actionTypeId || !reason.trim() || !effectiveDate)
      return setError("Complete required action fields.")
    setBusy(true); setError("")
    try {
      await actionsApi.save(companyId, {
        actionNumber: actionNumber.trim(), caseId, decisionId, employeeId, actionTypeId,
        reason: reason.trim(), effectiveDate, endDate: null,
      })
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save action.") }
    finally { setBusy(false) }
  }
  return <Dialog title="New disciplinary action" onClose={onClose}>
    <form className="space-y-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Action number" htmlFor="action-number" required><Input id="action-number" required value={actionNumber} onChange={e => setActionNumber(e.target.value)} /></FormField>
        <FormField label="Case ID" htmlFor="action-case" required><Input id="action-case" required value={caseId} onChange={e => setCaseId(e.target.value)} /></FormField>
        <FormField label="Decision ID" htmlFor="action-decision" required><Input id="action-decision" required value={decisionId} onChange={e => setDecisionId(e.target.value)} /></FormField>
        <FormField label="Employee ID" htmlFor="action-employee" required><Input id="action-employee" required value={employeeId} onChange={e => setEmployeeId(e.target.value)} /></FormField>
        <FormField label="Action type ID" htmlFor="action-type" required><Input id="action-type" required value={actionTypeId} onChange={e => setActionTypeId(e.target.value)} /></FormField>
        <FormField label="Effective date" htmlFor="action-effective" required><Input id="action-effective" type="date" required value={effectiveDate} onChange={e => setEffectiveDate(e.target.value)} /></FormField>
      </div>
      <FormField label="Reason" htmlFor="action-reason" required><Input id="action-reason" required value={reason} onChange={e => setReason(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save action</Button></DialogActions>
    </form>
  </Dialog>
}

function ActionDetail({ item, canExecute, busy, onClose, onExecute }: {
  item: DisciplinaryAction
  canExecute: boolean
  busy: boolean
  onClose: () => void
  onExecute: (status: "Scheduled" | "Executed" | "Failed" | "Cancelled", notes: string) => void
}) {
  const [notes, setNotes] = useState("")
  return <Dialog title={item.actionNumber} onClose={onClose}>
    <div className="space-y-4 text-sm">
      <div><div className="text-xs text-muted-foreground">Status</div><div>{item.status}</div></div>
      <div><div className="text-xs text-muted-foreground">Effective date</div><div>{item.effectiveDate}</div></div>
      <div><div className="text-xs text-muted-foreground">Reason</div><div>{item.reason}</div></div>
      {canExecute && item.status !== "Executed" && item.status !== "Cancelled" && (
        <div className="space-y-3">
          <FormField label="Execution notes" htmlFor="action-notes"><Input id="action-notes" value={notes} onChange={e => setNotes(e.target.value)} /></FormField>
          <DialogActions>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onExecute("Scheduled", notes)}>Schedule</Button>
            <Button size="sm" disabled={busy} onClick={() => onExecute("Executed", notes)}>Mark executed</Button>
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => onExecute("Cancelled", notes)}>Cancel</Button>
          </DialogActions>
        </div>
      )}
      <div className="flex justify-end"><Button type="button" variant="outline" onClick={onClose}>Close</Button></div>
    </div>
  </Dialog>
}
