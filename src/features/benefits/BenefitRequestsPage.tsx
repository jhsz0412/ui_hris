import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useSearchParams } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { benefitsApi as api, REQUEST_STATUSES, REQUEST_TYPES, SETTLEMENT_STATUSES,
  type BenefitRequest, type MyBenefits } from "./benefits-api"

const utilization = ["None", "Reserved", "Utilized", "Released", "Reversed"]
const options = (labels: string[]) => labels.slice(1).map((label, i) =>
  <option key={label} value={i + 1}>{label}</option>)

export default function BenefitRequestsPage() {
  const ids = useCompanyIds()
  const generation = useCompanyGeneration()
  return <div className="space-y-6">
    <PageHeader title="Benefit Requests" description="Review employee benefit applications and claims." />
    {ids.length === 1 ? <Workspace key={ids[0] + ":" + generation} company={ids[0]} />
      : <Alert>Select one company to view benefit requests.</Alert>}
  </div>
}

function Workspace({ company }: { company: string }) {
  const writable = useWriteCompanyId() === company
  const manage = usePermission("benefits.requests.manage") && writable
  const settle = usePermission("benefits.settlement.manage") && writable
  const canReadEmployees = usePermission("benefits.employees.read")
  const canReadPlans = usePermission("benefits.plans.read")
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const status = params.get("status") ?? ""
  const [selected, setSelected] = useState<string>()
  const [editing, setEditing] = useState<string>()
  const requests = useQuery({
    queryKey: ["benefits", company, "requests"],
    queryFn: ({ signal }) => api.requests(company, signal),
  })
  const employees = useQuery({
    queryKey: ["benefits", company, "eligibility-employees"],
    queryFn: ({ signal }) => api.eligibilityEmployees(company, signal),
    enabled: canReadEmployees,
  })
  const refresh = () => client.invalidateQueries({ queryKey: ["benefits", company] })
  const rows = (requests.data ?? []).filter(row => !status || (status === "pending"
    ? row.status === 2 || row.status === 3
    : status === "unsettled" ? row.settlementStatus === 1 : row.status === Number(status)))
  const request = requests.data?.find(row => row.id === selected)
  return <>
    <DirectorySurface title="Requests and claims" toolbar={<div className="flex flex-wrap gap-2">
      <Select aria-label="Request status" value={status} onChange={e => setParams(e.target.value ? { status: e.target.value } : {})}>
        <option value="">All statuses</option><option value="pending">Pending approval</option>
        <option value="unsettled">Approved and unsettled</option>{options(REQUEST_STATUSES)}
      </Select>
      {manage && canReadEmployees && canReadPlans &&
        <Button onClick={() => setEditing(crypto.randomUUID())}>New request</Button>}
    </div>}>
      {requests.error && <Alert variant="destructive">{requests.error.message}</Alert>}
      {requests.isPending && <LoadingState rows={3}>Loading requests…</LoadingState>}
      {requests.isSuccess && rows.length === 0 && <div className="p-4"><EmptyState title="No matching requests." /></div>}
      {rows.length > 0 && <DirectoryRows label="Benefit requests" rows={rows} columns={[
        { key: "plan", label: "Benefit", primary: true, cell: row => <>{row.planName}<div className="text-muted-foreground">
          {employees.data?.find(employee => employee.employeeId === row.employeeId)?.fullName ?? REQUEST_TYPES[row.kind]}</div></> },
        { key: "type", label: "Request type", cell: row => REQUEST_TYPES[row.kind] },
        { key: "date", label: "Occurrence", cell: row => row.occurrenceDate },
        { key: "status", label: "Approval", cell: row => <Badge variant="muted">{REQUEST_STATUSES[row.status]}</Badge> },
        { key: "settlement", label: "Settlement", cell: row => SETTLEMENT_STATUSES[row.settlementStatus] },
        { key: "view", label: "Actions", actions: true, cell: row =>
          <Button variant="outline" onClick={() => setSelected(row.id)}>Open request</Button> },
      ]} />}
    </DirectorySurface>
    {request && !editing && <RequestDetail key={request.id} company={company} row={request} close={() => setSelected(undefined)}
      manage={manage} settle={settle} edit={canReadEmployees && canReadPlans ? () => setEditing(request.id) : undefined}
      refresh={refresh} />}
    {editing && <RequestEditor key={editing} company={company} id={editing} row={request?.id === editing ? request : undefined}
      employees={employees.data ?? []} close={() => setEditing(undefined)}
      saved={async () => { await refresh(); setSelected(editing); setEditing(undefined) }} />}
  </>
}

export function RequestEditor({ company, id, row, employees, close, saved, mine }: {
  company: string
  id: string
  row?: BenefitRequest
  employees: { employeeId: string; fullName: string; employeeNumber: string }[]
  close: () => void
  saved: () => Promise<void>
  mine?: MyBenefits
}) {
  const [employee, setEmployee] = useState(mine?.employeeId ?? row?.employeeId ?? "")
  const [plan, setPlan] = useState(row?.planId ?? "")
  const [kind, setKind] = useState(row?.kind ?? 1)
  const [enrollment, setEnrollment] = useState(row?.enrollmentId ?? "")
  const [document, setDocument] = useState(row?.documentVersionId ?? "")
  const readEnrollments = usePermission("benefits.enrollments.read")
  const readEntitlements = usePermission("benefits.entitlements.read")
  const sensitive = usePermission("benefits.sensitive.read")
  const canOpenFiles = usePermission("employees.documents.read")
  const canOpenOwnFiles = usePermission("employees.documents.self.read")
  const claim = kind === 4 || kind === 5
  const plans = useQuery({ queryKey: ["benefits", company, "plans"], queryFn: ({ signal }) => api.plans(company, signal),
    enabled: !mine })
  const enrollments = useQuery({
    queryKey: ["benefits", company, "enrollments"],
    queryFn: ({ signal }) => api.enrollments(company, signal),
    enabled: !mine && readEnrollments && !!employee && kind !== 1,
  })
  const dependents = useQuery({
    queryKey: ["benefits", company, "enrollment-dependents", employee],
    queryFn: ({ signal }) => api.enrollmentDependents(company, employee, signal),
    enabled: !mine && sensitive && readEnrollments && !!employee && kind === 2,
  })
  const entitlements = useQuery({
    queryKey: ["benefits", company, "entitlements"],
    queryFn: ({ signal }) => api.entitlements(company, signal),
    enabled: !mine && readEntitlements && !!enrollment && claim,
  })
  const evidence = useQuery({
    queryKey: ["benefits", company, "request-evidence", mine ? "own" : employee],
    queryFn: ({ signal }) => mine ? api.myEvidence(company, signal) : api.requestEvidence(company, employee, signal),
    enabled: mine ? canOpenOwnFiles : sensitive && !!employee,
  })
  const coverageChoices = mine?.enrollments ?? enrollments.data ?? []
  const planChoices = new Map((mine
    ? mine.plans.filter(item => item.eligibility.eligible).map(item => [item.plan.id, item.plan.definition.name] as const)
    : (plans.data ?? []).filter(item => item.status === 2).map(item => [item.id, item.definition.name] as const)))
  if (kind !== 1) {
    for (const coverage of coverageChoices)
      if (coverage.employeeId === employee) planChoices.set(coverage.planId, coverage.planName)
  }
  const mutation = useMutation({
    mutationFn: (form: FormData) => {
      const file = evidence.data?.find(item => item.versionId === document)
      return api.saveRequest(company, id, {
        employeeId: employee, planId: plan, kind, occurrenceDate: String(form.get("occurrence")),
        enrollmentId: enrollment || null, dependentId: String(form.get("dependent") || "") || null,
        entitlementId: String(form.get("entitlement") || "") || null,
        amount: form.get("amount") ? Number(form.get("amount")) : null,
        reason: String(form.get("reason")), remarks: String(form.get("remarks") || "") || null,
        receiptReference: String(form.get("receipt") || "") || null,
        documentId: file?.documentId ?? (document ? row?.documentId ?? null : null),
        documentVersionId: document || null, rowVersion: row?.rowVersion,
      }, !row, !!mine)
    },
    onSuccess: saved,
  })
  const error = mutation.error ?? plans.error ?? enrollments.error ?? entitlements.error ?? dependents.error
  return <Dialog title={row ? "Edit request" : "New benefit request"} size="lg" onClose={close}>
    {error && <Alert variant="destructive">{error.message}</Alert>}
    <form onSubmit={event => { event.preventDefault(); mutation.mutate(new FormData(event.currentTarget)) }}>
      <fieldset className="grid gap-3 sm:grid-cols-2" disabled={mutation.isPending}>
        {!mine && <FormField label="Employee">
          <Select required value={employee} disabled={!!row} onChange={e => { setEmployee(e.target.value); setEnrollment(""); setDocument("") }}>
            <option value="">Select an employee</option>{employees.map(item =>
              <option key={item.employeeId} value={item.employeeId}>{item.fullName} ({item.employeeNumber})</option>)}
          </Select>
        </FormField>}
        <FormField label="Request type">
          <Select value={kind} onChange={e => { setKind(Number(e.target.value)); setEnrollment("") }}>
            {mine || sensitive ? options(REQUEST_TYPES) : <><option value={1}>Enrollment</option><option value={3}>Benefit application</option></>}
          </Select>
        </FormField>
        <FormField label="Benefit plan">
          <Select required value={plan} onChange={e => { setPlan(e.target.value); setEnrollment("") }}>
            <option value="">Select a plan</option>{Array.from(planChoices, ([id, title]) =>
              <option key={id} value={id}>{title}</option>)}
          </Select>
        </FormField>
        <FormField label="Occurrence date">
          <Input type="date" name="occurrence" required defaultValue={row?.occurrenceDate} />
        </FormField>
        {kind !== 1 && (mine || readEnrollments) && <FormField label="Enrollment">
          <Select value={enrollment} onChange={e => setEnrollment(e.target.value)}>
            <option value="">Select coverage if applicable</option>{coverageChoices.filter(item => item.employeeId === employee &&
              item.planId === plan).map(item => <option key={item.id} value={item.id}>{item.coverageStartDate} to {item.coverageEndDate ?? "open"}</option>)}
          </Select>
        </FormField>}
        {kind === 2 && <FormField label="Dependent">
          <Select name="dependent" required defaultValue={row?.dependentId ?? ""}><option value="">Select a dependent</option>
            {(mine?.dependents ?? dependents.data)?.filter(item => item.isDependent).map(item => <option key={item.id} value={item.id}>{item.fullName}</option>)}
          </Select>
        </FormField>}
        {claim && <FormField label="Amount or quantity">
          <Input name="amount" type="number" min="0.01" step="0.01" required defaultValue={row?.requestedAmount ?? ""} />
        </FormField>}
        {claim && (mine || readEntitlements) && !!enrollment && <FormField label="Entitlement">
          <Select key={enrollment} name="entitlement" defaultValue={row?.entitlementId ?? ""}>
            <option value="">No entitlement selected</option>{(mine?.entitlements ?? entitlements.data)?.filter(item => item.enrollmentId === enrollment)
              .map(item => <option key={item.id} value={item.id}>{item.name} ({item.totalAvailable} available)</option>)}
          </Select>
        </FormField>}
        {claim && <FormField label="Receipt reference">
          <Input name="receipt" required={kind === 4} maxLength={100} defaultValue={row?.receiptReference ?? ""} />
        </FormField>}
        {(mine ? canOpenOwnFiles : sensitive) && !!employee && <FormField label="Employee Files evidence">
          <Select value={document} onChange={e => setDocument(e.target.value)} required={kind === 4}>
            <option value="">Choose an authorized document version</option>
            {evidence.data?.map(file => <option key={file.versionId} value={file.versionId}>{file.fileName}</option>)}
          </Select>
          {(mine || canOpenFiles) && <Link className="text-sm underline"
            to={mine ? "/account#employee-files" : "/organization/employees/" + employee + "?tab=documents"}>Open Employee Files</Link>}
          {evidence.error && <span className="text-sm text-muted-foreground">{evidence.error.message}</span>}
        </FormField>}
        <FormField className="sm:col-span-2" label="Reason">
          <Textarea name="reason" required maxLength={1000}
            defaultValue={row?.reason ?? ""} />
        </FormField>
        <FormField className="sm:col-span-2" label="Remarks">
          <Input name="remarks" maxLength={1000} defaultValue={row?.remarks ?? ""} />
        </FormField>
        <div><Button type="submit">Save draft</Button></div>
      </fieldset>
    </form>
  </Dialog>
}

export function RequestDetail({ company, row, manage, settle, edit, close, refresh, self = false }: {
  company: string
  row: BenefitRequest
  manage: boolean
  settle: boolean
  edit?: () => void
  close: () => void
  refresh: () => Promise<void>
  self?: boolean
}) {
  const [action, setAction] = useState("")
  const [submissionKey] = useState(() => crypto.randomUUID())
  const history = useQuery({
    queryKey: ["benefits", company, self ? "mine" : "requests", row.id, "history"],
    queryFn: ({ signal }) => api.requestHistory(company, row.id, signal, self),
  })
  const mutation = useMutation({
    mutationFn: (form: FormData) => {
      if (action === "submit") return api.changeRequest(company, row.id, "submit", { submissionKey, rowVersion: row.rowVersion }, self)
      if (action === "withdraw") return api.changeRequest(company, row.id, "withdraw",
        { reason: form.get("reason"), rowVersion: row.rowVersion }, true)
      if (action === "settle") return api.changeRequest(company, row.id, "settle",
        { reference: form.get("reference"), rowVersion: row.rowVersion })
      return api.changeRequest(company, row.id, action === "reverse" ? "reverse" : "decision", {
        status: action === "reverse" ? 0 : Number(action), reason: form.get("reason"),
        amount: form.get("amount") ? Number(form.get("amount")) : null, rowVersion: row.rowVersion,
      })
    },
    onSuccess: async () => { setAction(""); await refresh() },
  })
  const editable = row.status === 1 || row.status === 4
  const reviewing = !self && row.status === 2 && !row.requiresApproval
  const canManage = manage && row.reason !== null
  return <Dialog title={row.planName} size="lg" onClose={close}>
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2">
        <p>{REQUEST_TYPES[row.kind]} · {row.occurrenceDate}</p>
        <p>Approval <Badge variant="muted">{REQUEST_STATUSES[row.status]}</Badge></p>
        <p>Utilization {utilization[row.utilizationStatus]}</p>
        <p>Settlement {SETTLEMENT_STATUSES[row.settlementStatus]}</p>
        {row.requestedAmount !== null && <p>Requested {row.requestedAmount}</p>}
        {row.approvedAmount !== null && <p>Approved {row.approvedAmount}</p>}
        {row.approvalId && <p className="break-all">Approval reference {row.approvalId}</p>}
        {row.settlementReference && <p>Settlement reference {row.settlementReference}</p>}
      </div>
      {row.reason && <p className="whitespace-pre-wrap">{row.reason}</p>}
      {row.remarks && <p className="whitespace-pre-wrap">{row.remarks}</p>}
      {row.decisionReason && <p className="whitespace-pre-wrap">{row.decisionReason}</p>}
      {row.receiptReference && <p>Receipt {row.receiptReference}</p>}
      {row.documentVersionId && <p className="break-all">Employee Files version {row.documentVersionId}</p>}
      {row.cancellationPending && <Alert>Waiting for Centralized Approvals to confirm cancellation.</Alert>}
      {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
      <form className="space-y-3" onSubmit={e => { e.preventDefault(); mutation.mutate(new FormData(e.currentTarget)) }}>
        <fieldset disabled={mutation.isPending} className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {canManage && editable && edit && <Button type="button" variant="outline" onClick={edit}>Edit draft</Button>}
            {canManage && editable && <Button type="button" onClick={() => setAction("submit")}>Submit</Button>}
            {canManage && reviewing && <>
              <Button type="button" onClick={() => setAction("5")}>Approve</Button>
              <Button type="button" variant="outline" onClick={() => setAction("6")}>Reject</Button>
            </>}
            {!self && canManage && (row.status === 2 || row.status === 3) && !row.cancellationPending &&
              <Button type="button" variant="outline" onClick={() => setAction("4")}>Return</Button>}
            {(self ? manage : canManage) && row.status <= 4 && !row.cancellationPending &&
              <Button type="button" variant="outline" onClick={() => setAction(self ? "withdraw" : "8")}>
                {self ? "Withdraw request" : "Cancel request"}
              </Button>}
            {!self && canManage && row.utilizationStatus === 2 && row.settlementStatus !== 2 &&
              <Button type="button" variant="outline" onClick={() => setAction("reverse")}>Reverse utilization</Button>}
            {settle && row.settlementStatus === 1 &&
              <Button type="button" variant="outline" onClick={() => setAction("settle")}>Confirm settlement</Button>}
          </div>
          {action && <div key={action} className="space-y-2 rounded-lg border border-border p-3">
            {action === "5" && row.requestedAmount !== null &&
              <FormField label="Approved amount">
                <Input name="amount" type="number" min="0.01"
                max={row.requestedAmount} step="0.01" defaultValue={row.requestedAmount} />
              </FormField>}
            {action !== "submit" && action !== "settle" && <FormField label="Decision reason"><Input name="reason" maxLength={1000} required={action !== "5"} /></FormField>}
            {action === "settle" && <FormField label="Confirmed settlement reference"><Input name="reference" required maxLength={150} /></FormField>}
            <Button type="submit">Confirm {REQUEST_STATUSES[Number(action)]?.toLowerCase() ?? action}</Button>
          </div>}
        </fieldset>
      </form>
      {history.error && <Alert variant="destructive">{history.error.message}</Alert>}
      {!!history.data?.length && <ol aria-label="Request history" className="space-y-1 text-sm">
        {history.data.map((event, idx) => <li key={event.occurredAtUtc + idx}>
          {event.action} · {new Date(event.occurredAtUtc).toLocaleString()}</li>)}
      </ol>}
    </div>
  </Dialog>
}
