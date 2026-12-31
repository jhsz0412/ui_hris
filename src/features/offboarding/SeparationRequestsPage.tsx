import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { separationApi as api, type SeparationRequest, type SeparationInput } from "./separation-api"

export default function SeparationRequestsPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const write = useWriteCompanyId()
  const manage = usePermission("offboarding.requests.manage")
  return <div className="space-y-6"><PageHeader title="Separation Requests" />
    {company ? <SeparationWorkspace key={company + ":" + generation} company={company} manage={manage && company === write} />
      : <Alert>Select one company to view its separation requests.</Alert>}
  </div>
}

export function SeparationWorkspace({ company, manage, self = false }: { company: string; manage: boolean; self?: boolean }) {
  const [params] = useSearchParams()
  const [id, setId] = useState<string | null>(self ? null : params.get("request"))
  const [editor, setEditor] = useState<"new" | SeparationRequest | null>(null)
  const [status, setStatus] = useState("")
  const client = useQueryClient()
  const base = ["offboarding", company, "requests", self]
  const list = useQuery({ queryKey: [...base, "list"], queryFn: ({ signal }) => api.list(company, self, signal) })
  const detail = useQuery({ queryKey: [...base, id], enabled: !!id, queryFn: ({ signal }) => api.detail(company, id!, self, signal) })
  const approval = useQuery({
    queryKey: [...base, id, "approval"], enabled: !!id && !!detail.data?.approvalId,
    queryFn: ({ signal }) => api.progress(company, id!, self, signal),
  })
  const rows = (list.data ?? []).filter(item => !status || item.status === status)
  async function updated(item: SeparationRequest) {
    setEditor(null)
    setId(item.id)
    client.setQueryData([...base, item.id], item)
    await client.invalidateQueries({ queryKey: ["offboarding", company] })
  }
  return <>
    <DirectorySurface title={self ? "My separation requests" : "Company requests"} toolbar={<div className="flex flex-wrap gap-2">
      <Select aria-label="Request status" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">All statuses</option>{["Draft", "Submitted", "UnderApproval", "Approved", "Returned", "Rejected", "Withdrawn", "Cancelled"].map(x =>
          <option key={x} value={x}>{x.replace(/([a-z])([A-Z])/g, "$1 $2")}</option>)}
      </Select>
      {manage && <Button onClick={() => setEditor("new")}>{self ? "New resignation request" : "New separation request"}</Button>}
    </div>}>
      {list.isPending ? <LoadingState rows={3}>Loading requests…</LoadingState> : list.error ?
        <Alert variant="destructive">{list.error.message}</Alert> : rows.length === 0 ? <div className="p-4"><EmptyState title="No matching requests." /></div> :
        <DirectoryRows label="Separation requests" rows={rows} columns={[
          { key: "employee", label: self ? "Requested" : "Employee", primary: true, cell: row =>
            <Button variant="link" onClick={() => setId(row.id)}>{self ? row.requested : row.employeeName ?? "Employee"}</Button> },
          { key: "status", label: "Status", cell: row => row.status.replace(/([a-z])([A-Z])/g, "$1 $2") },
          { key: "effective", label: "Proposed effective date", cell: row => row.effectiveDate },
        ]} />}
    </DirectorySurface>
    {id && !editor && <Dialog title="Separation request" onClose={() => setId(null)} size="xl">
      {detail.isPending ? <LoadingState className="p-0">Loading request…</LoadingState> : detail.error ? <ErrorState className="p-4" message={detail.error.message} onRetry={() => void detail.refetch()} />
        : <div className="space-y-4">
          <dl className="grid gap-2 sm:grid-cols-2">
            <div><dt className="text-sm text-muted-foreground">Origin</dt><dd>{detail.data.employeeInitiated ? "Employee resignation" : "HR initiated"}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Status</dt><dd>{detail.data.status}{detail.data.dulyAuthorized ? " · Authority confirmed" : ""}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Last working day</dt><dd>{detail.data.lastWorkingDay}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Proposed effective date</dt><dd>{detail.data.effectiveDate}</dd></div>
          </dl>
          <p className="whitespace-pre-wrap">{detail.data.reason}</p>
          {detail.data.confidentialRemarks && <Alert>{detail.data.confidentialRemarks}</Alert>}
          {detail.data.references?.contractId && <Link className="text-sm underline" to="/personnel/contracts">Open Personnel Contracts</Link>}
          {detail.data.references?.disciplinaryActionId && <Link className="text-sm underline" to="/employee-relations/actions">Open Disciplinary Actions</Link>}
          {approval.data && <ul className="grid gap-1 text-sm">{approval.data.levels.map(level => <li key={level.number}>
            {level.name} · {level.status} · {level.approvedTasks}/{level.totalTasks} approved
          </li>)}</ul>}
          {approval.error && <Alert variant="destructive">{approval.error.message}</Alert>}
          {manage && (!self || detail.data.employeeInitiated) && <RequestActions item={detail.data} company={company}
            self={self} updated={updated} edit={() => setEditor(detail.data)} />}
          {detail.data.history.length > 0 && <details className="rounded-lg border p-3"><summary>Request history</summary>
            <ul className="space-y-2 text-sm">{detail.data.history.map(event => <li key={event.id}>
              {event.action} · {new Date(event.atUtc).toLocaleString()}{event.remarks && <p>{event.remarks}</p>}
            </li>)}</ul></details>}
        </div>}
    </Dialog>}
    {editor && <Dialog title={editor === "new" ? "New request" : "Amend request"} onClose={() => setEditor(null)} size="lg">
      <RequestForm company={company} self={self} current={editor === "new" ? undefined : editor} updated={updated} />
    </Dialog>}
  </>
}

function RequestForm({ company, self, current, updated }: {
  company: string; self: boolean; current?: SeparationRequest; updated: (item: SeparationRequest) => Promise<void>
}) {
  const confidential = usePermission("offboarding.confidential") && !self
  const refs = current?.references
  const [draft, setDraft] = useState<SeparationInput>({
    employeeId: current?.employeeId ?? "", reasonId: current?.reasonId ?? "", reason: current?.reason ?? "",
    confidentialRemarks: current?.confidentialRemarks ?? null, lastWorkingDay: current?.lastWorkingDay ?? "",
    effectiveDate: current?.effectiveDate ?? "", references: refs ?? { contractId: null, disciplinaryActionId: null, documentId: null, documentVersionId: null },
    rowVersion: current?.rowVersion ?? null,
  })
  const options = useQuery({ queryKey: ["offboarding", company, "request-options", self], queryFn: ({ signal }) => api.options(company, self, signal) })
  const employee = draft.employeeId || (self ? options.data?.employees[0]?.id : undefined) || ""
  const sources = useQuery({
    queryKey: ["offboarding", company, "request-sources", self, employee], enabled: !!employee,
    queryFn: ({ signal }) => api.sources(company, employee, self, signal),
  })
  const mutation = useMutation({ mutationFn: async () => updated(await api.save(company, self, {
    ...draft, employeeId: employee, reasonId: draft.reasonId || (self ? options.data?.reasons[0]?.id ?? "" : ""),
  }, current?.id)) })
  const update = (edit: Partial<SeparationInput>) => setDraft(previous => ({ ...previous, ...edit }))
  function submit(event: FormEvent) { event.preventDefault(); mutation.mutate() }
  if (options.isPending) return <LoadingState className="p-0">Loading request options…</LoadingState>
  if (options.error) return <Alert variant="destructive">{options.error.message}</Alert>
  const notice = options.data.noticeDays[draft.reasonId || (self ? options.data.reasons[0]?.id ?? "" : "")] ?? 0
  return <form onSubmit={submit} className="grid gap-3">
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {!self && <>
      <FormField label="Employee">
        <SearchableSelect required disabled={!!current} value={employee}
        onValueChange={nextValue => update({ employeeId: nextValue, references: { contractId: null, disciplinaryActionId: null, documentId: null, documentVersionId: null } })}
        aria-label="Employee" placeholder="Select employee"
        options={options.data.employees.map(item => ({ value: item.id, label: item.name }))} />
      </FormField>
      <FormField label="Separation type">
        <SearchableSelect required value={draft.reasonId} onValueChange={nextValue => update({ reasonId: nextValue })}
        aria-label="Separation type" placeholder="Select type"
        options={options.data.reasons.map(item => ({ value: item.id, label: item.name }))} />
      </FormField>
    </>}
    <FormField label="Reason">
      <Textarea required maxLength={2000} value={draft.reason}
      onChange={e => update({ reason: e.target.value })} />
    </FormField>
    {confidential && <FormField label="Confidential remarks">
      <Textarea maxLength={2000}
      value={draft.confidentialRemarks ?? ""} onChange={e => update({ confidentialRemarks: e.target.value || null })} />
    </FormField>}
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label="Last working day">
        <Input required type="date" value={draft.lastWorkingDay} onChange={e => update({ lastWorkingDay: e.target.value })} />
      </FormField>
      <FormField label="Proposed effective date">
        <Input required type="date" min={draft.lastWorkingDay} value={draft.effectiveDate}
        onChange={e => update({ effectiveDate: e.target.value })} />
      </FormField>
    </div>
    {notice > 0 && <p className="text-sm text-muted-foreground">Company notice guidance: {notice} calendar days. HR reviews the applicable effective date.</p>}
    {sources.error && <Alert variant="destructive">{sources.error.message}</Alert>}
    {!!sources.data?.contracts.length && <FormField label="Contract">
      <SearchableSelect value={draft.references.contractId ?? ""}
      onValueChange={nextValue => update({ references: { ...draft.references, contractId: nextValue || null } })}
      aria-label="Contract" placeholder="No contract reference"
      options={sources.data.contracts.map(x => ({ value: x.id, label: x.name }))} />
    </FormField>}
    {!!sources.data?.disciplinaryActions.length && <FormField label="Disciplinary action">
      <SearchableSelect value={draft.references.disciplinaryActionId ?? ""}
      onValueChange={nextValue => update({ references: { ...draft.references, disciplinaryActionId: nextValue || null } })}
      aria-label="Disciplinary action" placeholder="No action reference"
      options={sources.data.disciplinaryActions.map(x => ({ value: x.id, label: x.name }))} />
    </FormField>}
    {!!sources.data?.documents.length && <FormField label="Existing Employee Files document">
      <SearchableSelect value={draft.references.documentId ?? ""}
      onValueChange={nextValue => {
        const selected = sources.data?.documents.find(x => x.id === nextValue)
        update({ references: { ...draft.references, documentId: selected?.id ?? null, documentVersionId: selected?.versionId ?? null } })
      }}
      aria-label="Existing Employee Files document" placeholder="No document reference"
      options={sources.data.documents.map(x => ({ value: x.id, label: x.name }))} />
    </FormField>}
    <Button type="submit" className="justify-self-end" disabled={mutation.isPending}>Save draft</Button>
  </form>
}

function RequestActions({ item, company, self, updated, edit }: {
  item: SeparationRequest; company: string; self: boolean; updated: (item: SeparationRequest) => Promise<void>; edit: () => void
}) {
  const [action, choose] = useState<string | null>(null)
  const [remarks, setRemarks] = useState("")
  const mutation = useMutation({ mutationFn: async (operation: string) => {
    await updated(await api.command(company, item.id, self, operation, remarks || null, item.rowVersion))
    choose(null)
    setRemarks("")
  } })
  const editable = !item.dulyAuthorized && (item.status === "Draft" || item.status === "Returned")
  const pending = ["Submitted", "UnderApproval"].includes(item.status)
  return <section className="space-y-2 border-t pt-3">
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <div className="flex flex-wrap gap-2">
      {editable && <><Button variant="outline" onClick={edit}>Amend</Button>
        <Button disabled={mutation.isPending} onClick={() => mutation.mutate("submit")}>Submit for approval</Button></>}
      {!self && !item.dulyAuthorized && (item.status === "Approved" || item.employeeInitiated && ["Returned", "Rejected"].includes(item.status)) &&
        <Button onClick={() => choose("confirm")}>Confirm separation authority</Button>}
      {!self && pending && <Button variant="outline" onClick={() => choose("return")}>Return for correction</Button>}
      {!item.dulyAuthorized && (pending || editable || item.status === "Approved") && <Button variant="outline"
        onClick={() => choose(self ? "withdraw" : "cancel")}>{self ? "Withdraw" : "Cancel request"}</Button>}
    </div>
    {action && <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); mutation.mutate(action) }}>
      <FormField className="flex-1" label={action === "confirm" ? "Recorded authority or resignation basis" : "Reason"}>
        <Input required maxLength={2000} value={remarks} onChange={e => setRemarks(e.target.value)} />
      </FormField>
      <Button type="submit" disabled={mutation.isPending}>Confirm</Button>
      <Button type="button" variant="outline" onClick={() => choose(null)}>Back</Button>
    </form>}
  </section>
}
