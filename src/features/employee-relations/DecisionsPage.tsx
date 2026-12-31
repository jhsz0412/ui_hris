import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { Scale } from "lucide-react"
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
import { investigationsApi, type Decision } from "./investigations-api"

export default function DecisionsPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const canManage = usePermission("employee-relations.decisions.manage")
  const [form, setForm] = useState(false)
  const list = useQuery({
    queryKey: ["employee-relations-decisions", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => investigationsApi.decisions(companyId!, signal),
  })
  async function submitDecision(decision: Decision) {
    await investigationsApi.submitDecision(companyId!, decision.id, decision.rowVersion)
    await list.refetch()
  }
  if (!companyId) return <div className="space-y-6"><PageHeader title="Notice of Decision" /><Alert>Select a company to view decisions.</Alert></div>
  return (
    <div className="space-y-6">
      <PageHeader title="Notice of Decision" description="Draft and track Notices of Decision."
        actions={canManage && <Button type="button" onClick={() => setForm(true)}>New decision</Button>} />
      <DirectorySurface title="Decisions">
        {list.isPending ? <LoadingState rows={3} className="p-5">Loading decisions…</LoadingState>
          : list.error ? <div className="p-5"><Alert variant="destructive">{list.error.message}</Alert></div>
            : (list.data ?? []).length ? <DirectoryRows label="Decisions" rows={list.data ?? []} columns={[
              { key: "number", label: "Decision", primary: true, cell: item => item.decisionNumber },
              { key: "case", label: "Case", cell: item => item.caseId },
              { key: "status", label: "Status", width: "9rem", cell: item => item.status },
              { key: "actions", label: "Actions", actions: true, width: "8rem", cell: item => canManage && item.status === "Draft"
                ? <Button size="sm" variant="outline" onClick={() => void submitDecision(item)}>Submit approval</Button>
                : null },
            ]} /> : <EmptyState icon={<Scale />} title="No decisions" description="Create a Notice of Decision." />}
      </DirectorySurface>
      {form && <DecisionForm companyId={companyId} onClose={() => setForm(false)} onSaved={() => setForm(false)} />}
    </div>
  )
}

function DecisionForm({ companyId, onClose, onSaved }: { companyId: string; onClose: () => void; onSaved: () => void }) {
  const [decisionNumber, setDecisionNumber] = useState("")
  const [caseId, setCaseId] = useState("")
  const [respondent, setRespondent] = useState("")
  const [decisionText, setDecisionText] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!decisionNumber.trim() || !caseId || !respondent || !decisionText.trim()) return setError("Complete required decision fields.")
    setBusy(true); setError("")
    try {
      await investigationsApi.saveDecision(companyId, {
        decisionNumber: decisionNumber.trim(), caseId, respondentEmployeeId: respondent,
        investigationId: null, decisionText: decisionText.trim(), outcomeRemarks: null,
      })
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save decision.") }
    finally { setBusy(false) }
  }
  return <Dialog title="New Notice of Decision" size="lg" onClose={onClose}>
    <form className="space-y-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Decision number" htmlFor="decision-number" required><Input id="decision-number" required value={decisionNumber} onChange={e => setDecisionNumber(e.target.value)} /></FormField>
        <FormField label="Case ID" htmlFor="decision-case" required><Input id="decision-case" required value={caseId} onChange={e => setCaseId(e.target.value)} /></FormField>
        <FormField label="Respondent employee ID" htmlFor="decision-respondent" required><Input id="decision-respondent" required value={respondent} onChange={e => setRespondent(e.target.value)} /></FormField>
      </div>
      <FormField label="Decision text" htmlFor="decision-text" required><Textarea id="decision-text" required className="min-h-32" value={decisionText} onChange={e => setDecisionText(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save draft</Button></DialogActions>
    </form>
  </Dialog>
}
