import { FormField } from "@/components/ui/form-field"
import { useState, type FormEvent } from "react"
import { useMutation } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { casesApi as api, type OffboardingCase } from "./case-api"

type Command =
  | { kind: "approve" | "execute" }
  | { kind: "reopen" | "cancel" | "close"; remarks: string }
  | { kind: "obligation"; obligationId: string; action: "resolve" | "waive" | "reopen"; remarks: string }

export default function OffboardingLifecycle({ record, company, manage, changed }: {
  record: OffboardingCase
  company: string
  manage: boolean
  changed: (updated: OffboardingCase) => Promise<void>
}) {
  const [command, setCommand] = useState<{
    kind: "reopen" | "cancel" | "close" | "obligation"
    obligationId?: string
    obligationAction?: "resolve" | "waive" | "reopen"
  } | null>(null)
  const [remarks, setRemarks] = useState("")
  const [payStatus, setPayStatus] = useState<"Requested" | "Completed" | "NotApplicable">(
    record.finalPay.status === "Completed" || record.finalPay.status === "NotApplicable" ? record.finalPay.status : "Requested")
  const [payReference, setPayReference] = useState(record.finalPay.reference ?? "")
  const [payNotes, setPayNotes] = useState(record.finalPay.notes ?? "")
  const mutation = useMutation({
    mutationFn: async (request: Command) => {
      switch (request.kind) {
        case "approve":
          return api.review(company, record.id, { action: "approve", remarks: null, rowVersion: record.rowVersion })
        case "reopen":
          return api.review(company, record.id, { action: "reopen", remarks: request.remarks, rowVersion: record.rowVersion })
        case "cancel":
          return api.cancel(company, record.id, { reason: request.remarks, rowVersion: record.rowVersion })
        case "execute":
          return api.execute(company, record.id, record.rowVersion)
        case "close":
          return api.close(company, record.id, { remarks: request.remarks || null, rowVersion: record.rowVersion })
        case "obligation":
          return api.obligation(company, record.id, request.obligationId, {
            action: request.action, remarks: request.remarks || null, rowVersion: record.obligations.find(x => x.id === request.obligationId)!.rowVersion,
          })
      }
    },
    onSuccess: async updated => {
      await changed(updated)
      setCommand(null)
      setRemarks("")
    },
  })
  const payMutation = useMutation({
    mutationFn: () => api.finalPay(company, record.id, {
      status: payStatus, reference: payReference.trim() || null, notes: payNotes.trim() || null, rowVersion: record.rowVersion,
    }),
    onSuccess: changed,
  })
  const active = record.status !== "Cancelled" && record.status !== "Closed"
  const canCancel = manage && active && !record.executionStartedAtUtc
  const canApprove = manage && record.status === "Open"
  const canReopen = manage && record.status === "PendingExecution" && !record.executionStartedAtUtc
  const canExecute = manage && record.status === "PendingExecution" && record.executionDue
  const actionError = mutation.error ?? payMutation.error

  function begin(kind: "reopen" | "cancel" | "close" | "obligation", obligationId?: string,
    obligationAction?: "resolve" | "waive" | "reopen") {
    mutation.reset()
    setRemarks("")
    setCommand({ kind, obligationId, obligationAction })
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!command) return
    const note = remarks.trim()
    if ((command.kind === "reopen" || command.kind === "cancel") && !note) return
    if (command.kind === "obligation") {
      const obligation = record.obligations.find(x => x.id === command.obligationId)
      if (!obligation || !command.obligationAction) return
      const request: Command = {
        kind: "obligation", obligationId: obligation.id, action: command.obligationAction, remarks: note,
      }
      mutation.mutate(request)
      return
    }
    mutation.mutate({ kind: command.kind, remarks: note })
  }

  return <section className="space-y-3 rounded-lg border p-4" aria-label="Final clearance and separation">
    <div>
      <h3 className="text-base font-semibold">Final clearance and separation</h3>
      <p className="text-sm text-muted-foreground">
        Clearance approval, effective employment separation, follow-up, and closure are tracked separately.
      </p>
    </div>
    {record.status === "PendingExecution" && <div className="space-y-1 text-sm">
      <p>Execution reference: {record.executionReference ?? "Assigned when execution starts"} · Attempts: {record.executionAttempts}</p>
      <p>Personnel contracts: {record.contractsCompleted ? "Reconciled" : "Pending"} · Leave: {record.leaveCompleted ? "Reviewed" : "Pending"}
        {" · "}Scheduling: {record.schedulingCompleted ? "Reviewed" : "Pending"} · Employment: {record.separationCompleted ? "Separated" : "Pending"}
        {" · "}Identity access: {record.accessCompleted ? "Reviewed" : "Pending"}</p>
      {record.executionLastError && <Alert variant="destructive">Last execution attempt: {record.executionLastError}</Alert>}
      {!record.executionDue && <p className="text-muted-foreground">Execution is available on or after {record.effectiveDate}.</p>}
    </div>}
    {record.status === "Executed" && <p className="text-sm">Employment separation executed{record.executedAtUtc ? ` at ${record.executedAtUtc}` : ""}.
      {record.openObligations > 0 && ` ${record.openObligations} follow-up obligation(s) remain.`}</p>}
    {record.status === "Closed" && <p className="text-sm">Offboarding closed{record.closedAtUtc ? ` at ${record.closedAtUtc}` : ""}.</p>}
    {record.status === "Cancelled" && <p className="text-sm">Offboarding cancelled: {record.cancelReason}</p>}

    {manage && active && <div className="flex flex-wrap gap-2">
      {canApprove && <Button size="sm" onClick={() => mutation.mutate({ kind: "approve" })} disabled={mutation.isPending}>
        Approve final clearance
      </Button>}
      {canExecute && <Button size="sm" onClick={() => mutation.mutate({ kind: "execute" })} disabled={mutation.isPending}>
        Execute effective separation
      </Button>}
      {canReopen && <Button size="sm" variant="outline" onClick={() => begin("reopen")}>Reopen clearance review</Button>}
      {canCancel && <Button size="sm" variant="outline" onClick={() => begin("cancel")}>Cancel offboarding</Button>}
    </div>}

    {manage && record.status === "Executed" && <>
      <div className="space-y-2">
        <h4 className="font-medium">Outstanding follow-up</h4>
        {record.obligations.length === 0 && <p className="text-sm text-muted-foreground">No follow-up obligations.</p>}
        {record.obligations.map(obligation => <div key={obligation.id} className="space-y-1 rounded border p-3">
          <p className="text-sm">{obligation.description}</p>
          <p className="text-xs text-muted-foreground">{obligation.kind} · {obligation.status}</p>
          {obligation.remarks && <p className="text-sm">{obligation.remarks}</p>}
          <div className="flex gap-2">
            {obligation.status === "Open"
              ? <>
                <Button size="sm" variant="outline" onClick={() => {
                  mutation.mutate({ kind: "obligation", obligationId: obligation.id, action: "resolve", remarks: "" })
                }} disabled={mutation.isPending}>Resolve</Button>
                <Button size="sm" variant="outline" onClick={() => begin("obligation", obligation.id, "waive")}>Waive</Button>
              </>
              : <Button size="sm" variant="outline" onClick={() => begin("obligation", obligation.id, "reopen")}>Reopen</Button>}
          </div>
        </div>)}
      </div>
      <form className="grid gap-2 rounded border p-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); payMutation.mutate() }}>
        <h4 className="font-medium sm:col-span-2">Final-pay handoff (no pay calculation)</h4>
        <FormField label="Handoff status">
          <Select value={payStatus} onChange={event => setPayStatus(event.target.value as typeof payStatus)}>
          <option value="Requested">Requested</option><option value="Completed">Completed</option><option value="NotApplicable">Not applicable</option>
        </Select>
        </FormField>
        <FormField label="Reference">
          <Input required={payStatus === "Completed"} maxLength={200}
          value={payReference} onChange={event => setPayReference(event.target.value)} />
        </FormField>
        <FormField className="sm:col-span-2" label="Notes">
          <Input required={payStatus === "NotApplicable"} maxLength={2000}
          value={payNotes} onChange={event => setPayNotes(event.target.value)} />
        </FormField>
        <p className="text-sm text-muted-foreground sm:col-span-2">Current status: {record.finalPay.status}{record.finalPay.reference ? ` · ${record.finalPay.reference}` : ""}</p>
        <Button size="sm" type="submit" className="sm:col-span-2 sm:justify-self-end" disabled={payMutation.isPending}>Update handoff</Button>
      </form>
      {record.canClose && <Button size="sm" onClick={() => begin("close")}>Close offboarding</Button>}
      {!record.canClose && <p className="text-sm text-muted-foreground">Resolve or waive all obligations and complete the final-pay handoff before closure.</p>}
    </>}
    {actionError && <Alert variant="destructive">{actionError.message}</Alert>}
    {command && <form className="grid gap-2 border-t pt-3" onSubmit={submit}>
      {command.kind === "obligation" && <p className="text-sm">{command.obligationAction === "waive" ? "Waiver reason" : "Reopening reason"}</p>}
      {command.kind !== "close" && <FormField label={command.kind === "cancel" ? "Cancellation reason" : command.kind === "reopen" ? "Review reopening reason" : "Reason"}>
        <Input autoFocus required={command.kind !== "obligation" || command.obligationAction !== "resolve"}
          maxLength={2000} value={remarks} onChange={event => setRemarks(event.target.value)} />
      </FormField>}
      {command.kind === "close" && <FormField label="Closure remarks">
        <Input maxLength={2000} value={remarks} onChange={event => setRemarks(event.target.value)} />
      </FormField>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={mutation.isPending || ((command.kind === "cancel" || command.kind === "reopen") && !remarks.trim())}>
          Confirm {command.kind === "obligation" ? command.obligationAction : command.kind}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setCommand(null)}>Keep open</Button>
      </div>
    </form>}
  </section>
}
