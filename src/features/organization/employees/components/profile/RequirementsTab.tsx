import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import {
  createEmployeeDocumentRequirementExemption,
  revokeEmployeeDocumentRequirementExemption,
} from "@/features/organization/employees/api/employee-document-api"
import { employeeCompletenessQueryKey } from "@/features/organization/employees/hooks/use-employees"
import type { EmployeeCompleteness } from "@/features/organization/employees/schemas/employee-schema"

export default function RequirementsTab({
  employeeId,
  canManageRequirements,
  completeness,
  isPending,
  error,
  onRetry,
  onOpenDocuments,
}: {
  employeeId: string
  canManageRequirements: boolean
  completeness?: EmployeeCompleteness
  isPending: boolean
  error?: string
  onRetry: () => void
  onOpenDocuments: () => void
}) {
  const queryClient = useQueryClient()
  const [exemptingId, setExemptingId] = useState<string | null>(null)
  const [reason, setReason] = useState("")
  const [expiresOn, setExpiresOn] = useState("")
  const [actionError, setActionError] = useState("")
  const [notice, setNotice] = useState("")
  const requirements = completeness?.documentRequirements ?? []
  const documents = completeness?.sections.find(section => section.key === "documents")
  const exemptionMutation = useMutation({
    mutationFn: (values: { documentTypeId: string; reason: string; expiresOn: string | null }) =>
      createEmployeeDocumentRequirementExemption(employeeId, values.documentTypeId,
        values.reason, values.expiresOn),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: employeeCompletenessQueryKey(employeeId) })
      setExemptingId(null)
      setReason("")
      setExpiresOn("")
      setNotice("Requirement exemption recorded.")
      setActionError("")
    },
    onError: error => setActionError(error instanceof Error ? error.message : "Unable to record exemption."),
  })
  const revokeMutation = useMutation({
    mutationFn: (values: { exemptionId: string; rowVersion: string }) =>
      revokeEmployeeDocumentRequirementExemption(employeeId, values.exemptionId, values.rowVersion),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: employeeCompletenessQueryKey(employeeId) })
      setNotice("Requirement exemption revoked.")
      setActionError("")
    },
    onError: error => setActionError(error instanceof Error ? error.message : "Unable to revoke exemption."),
  })
  const submitExemption = (event: React.FormEvent<HTMLFormElement>, documentTypeId: string) => {
    event.preventDefault()
    setActionError("")
    setNotice("")
    if (!reason.trim()) {
      setActionError("An exemption reason is required.")
      return
    }
    exemptionMutation.mutate({
      documentTypeId,
      reason: reason.trim(),
      expiresOn: expiresOn || null,
    })
  }
  const statusVariant = (status: string) => status === "Compliant" ? "success" as const
    : status === "Exempt" ? "info" as const
    : status === "Expiring" || status === "GracePeriod" || status === "Upcoming" ? "warning" as const
    : status === "PendingVerification" ? "muted" as const : "destructive" as const
  return <section className="space-y-4" aria-label="Document requirements">
    <div>
      <h2 className="text-sm font-semibold">Document requirements</h2>
      <p className="text-xs text-muted-foreground">
        Derived from the existing company document types and employee file records.
      </p>
    </div>
    {isPending ? <LoadingState className="p-0">Loading document requirements…</LoadingState>
      : error ? <div className="space-y-2">
        <Alert variant="destructive">{error}</Alert>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>Retry</Button>
      </div>
        : documents ? <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-medium">{documents.label}</h3>
              <p className="text-sm text-muted-foreground">
                {documents.isComplete ? "All currently configured required documents are present." : "Some configured documents are missing."}
              </p>
            </div>
            <Badge variant={documents.isComplete ? "success" : "warning"}>
              {documents.isComplete ? "Complete" : "Incomplete"}
            </Badge>
          </div>
          {documents.missingItems.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">
            {documents.missingItems.map(item => <li key={item}>{item}</li>)}
          </ul>}
          {actionError && <Alert variant="destructive">{actionError}</Alert>}
          {notice && <Alert role="status">{notice}</Alert>}
          {requirements.length > 0 && <ul className="divide-y divide-border rounded-lg border border-border">
            {requirements.map(item => <li key={item.documentTypeId} className="space-y-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{item.documentTypeName}</span>
                <Badge variant={statusVariant(item.status)}>{item.status.replace(/([A-Z])/g, " $1").trim()}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {item.dueDate ? `Due ${item.dueDate}` : "No deadline"}
                {item.graceEndsOn ? ` · Grace period ends ${item.graceEndsOn}` : ""}
                {item.expirationDate ? ` · Document expires ${item.expirationDate}` : ""}
              </p>
              {canManageRequirements && item.allowsExemption && item.exemptionId
                ? <Button type="button" size="xs" variant="outline"
                  onClick={() => revokeMutation.mutate({
                    exemptionId: item.exemptionId!, rowVersion: item.exemptionRowVersion ?? "",
                  })} disabled={revokeMutation.isPending}>
                  {revokeMutation.isPending ? "Revoking…" : "Revoke exemption"}
                </Button>
                : canManageRequirements && item.allowsExemption &&
                  <Button type="button" size="xs" variant="outline"
                    onClick={() => {
                      setExemptingId(exemptingId === item.documentTypeId ? null : item.documentTypeId)
                      setReason("")
                      setExpiresOn("")
                      setActionError("")
                    }}>
                    Exempt requirement
                  </Button>}
              {exemptingId === item.documentTypeId && <form
                aria-label={`Exempt ${item.documentTypeName} requirement`}
                onSubmit={event => submitExemption(event, item.documentTypeId)}
                className="space-y-3 rounded-md border border-border bg-muted/20 p-3">
                <FormField label="Reason" htmlFor={`exemption-reason-${item.documentTypeId}`} required>
                  <Input id={`exemption-reason-${item.documentTypeId}`} value={reason} maxLength={1000}
                    onChange={event => setReason(event.target.value)} disabled={exemptionMutation.isPending}/>
                </FormField>
                <FormField label="Expires on (optional)" htmlFor={`exemption-expiration-${item.documentTypeId}`}>
                  <Input id={`exemption-expiration-${item.documentTypeId}`} type="date" value={expiresOn}
                    onChange={event => setExpiresOn(event.target.value)} disabled={exemptionMutation.isPending}/>
                </FormField>
                <DialogActions>
                  <Button type="button" size="xs" variant="outline" onClick={() => setExemptingId(null)}
                    disabled={exemptionMutation.isPending}>Cancel</Button>
                  <Button type="submit" size="xs" disabled={exemptionMutation.isPending || !reason.trim()}>
                    {exemptionMutation.isPending ? "Saving…" : "Save exemption"}
                  </Button>
                </DialogActions>
              </form>}
            </li>)}
          </ul>}
          <Button type="button" variant="outline" size="sm" onClick={onOpenDocuments}>Open employee documents</Button>
        </div> : <Alert>No document requirement information is available for this employee.</Alert>}
  </section>
}
