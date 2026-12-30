import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import {
  ENROLLMENT_STATUSES,
  PREMIUM_ARRANGEMENTS,
  VERIFICATION_STATUSES,
  benefitsApi as api,
  type BenefitEmployment,
  type BenefitEnrollment,
  type BenefitEnrollmentDependent,
  type BenefitPlan,
} from "./benefits-api"

const today = () => new Date().toISOString().slice(0, 10)

export function EnrollmentStatusBadge({ status }: { status: number }) {
  return <Badge variant="muted" className={status === 2
    ? "w-fit bg-success-subtle text-success-subtle-foreground" : "w-fit"}>
    {ENROLLMENT_STATUSES[status] ?? "Unknown"}
  </Badge>
}

export function NewEnrollmentDialog({ company, employees, plans, onClose, renewal }: {
  company: string
  employees: BenefitEmployment[]
  plans: BenefitPlan[]
  onClose: () => void
  renewal?: BenefitEnrollment
}) {
  const client = useQueryClient()
  const published = plans.filter(plan => plan.status === 2)
  const [employeeId, setEmployeeId] = useState(renewal?.employeeId ?? "")
  const [planId, setPlanId] = useState(renewal?.planId ?? published[0]?.id ?? "")
  const [coverageStartDate, setCoverageStartDate] = useState(() => renewal?.coverageEndDate
    ? new Date(Date.parse(renewal.coverageEndDate) + 86_400_000).toISOString().slice(0, 10) : today())
  const [coverageEndDate, setCoverageEndDate] = useState("")
  const [providerReference, setProviderReference] = useState("")
  const [premiumArrangement, setPremiumArrangement] = useState(1)
  const [employeePremiumAmount, setEmployeePremiumAmount] = useState("0")
  const [employerPremiumAmount, setEmployerPremiumAmount] = useState("0")
  const [selected, setSelected] = useState<Record<string, { amount: string; document: string }>>({})
  const dependents = useQuery({
    queryKey: ["benefits", company, "enrollment-dependents", employeeId],
    queryFn: ({ signal }) => api.enrollmentDependents(company, employeeId, signal),
    enabled: !!employeeId,
  })
  const mutation = useMutation({
    mutationFn: () => api.createEnrollment(company, {
      employeeId,
      planId,
      coverageStartDate,
      coverageEndDate: coverageEndDate || null,
      providerReference: providerReference || null,
      premiumArrangement,
      employeePremiumAmount: Number(employeePremiumAmount || 0),
      employerPremiumAmount: Number(employerPremiumAmount || 0),
      dependents: Object.entries(selected).map(([dependentId, value]) => ({
        dependentId,
        additionalPremiumAmount: Number(value.amount || 0),
        documentReference: value.document || null,
      })),
    }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["benefits", company] })
      onClose()
    },
  })
  const options = (dependents.data ?? []).filter(item => item.isDependent)
  return <Dialog title="New benefit enrollment" size="xl" onClose={onClose}>
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
      {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
      {!published.length && <Alert>Publish a benefit plan before creating enrollments.</Alert>}
      <fieldset className="space-y-4" disabled={mutation.isPending}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1">Employee
            <Select required value={employeeId} onChange={event => {
              setEmployeeId(event.target.value)
              setSelected({})
            }}>
              <option value="">Select employee…</option>
              {employees.map(employee => <option key={employee.employeeId} value={employee.employeeId}>
                {employee.fullName} ({employee.employeeNumber})
              </option>)}
            </Select>
          </label>
          <label className="grid gap-1">Published plan
            <Select required value={planId} onChange={event => setPlanId(event.target.value)}>
              <option value="">Select plan…</option>
              {published.map(plan => <option key={plan.id} value={plan.id}>
                {plan.code} · {plan.definition.name} (rev {plan.publishedRevision})
              </option>)}
            </Select>
          </label>
          <label className="grid gap-1">Coverage start
            <Input required type="date" value={coverageStartDate}
              onChange={event => setCoverageStartDate(event.target.value)} />
          </label>
          <label className="grid gap-1">Coverage end
            <Input type="date" value={coverageEndDate} onChange={event => setCoverageEndDate(event.target.value)} />
          </label>
          <label className="grid gap-1">Provider reference
            <Input maxLength={150} value={providerReference}
              onChange={event => setProviderReference(event.target.value)} />
          </label>
          <label className="grid gap-1">Premium arrangement
            <Select value={premiumArrangement} onChange={event => setPremiumArrangement(Number(event.target.value))}>
              {Object.entries(PREMIUM_ARRANGEMENTS).map(([value, label]) =>
                <option key={value} value={value}>{label}</option>)}
            </Select>
          </label>
          <label className="grid gap-1">Employee premium
            <Input type="number" min="0" step="0.01" value={employeePremiumAmount}
              onChange={event => setEmployeePremiumAmount(event.target.value)} />
          </label>
          <label className="grid gap-1">Employer premium
            <Input type="number" min="0" step="0.01" value={employerPremiumAmount}
              onChange={event => setEmployerPremiumAmount(event.target.value)} />
          </label>
        </div>
        <div className="space-y-2 rounded-lg border border-border p-3">
          <p className="text-sm font-medium">Dependents from Organization profile</p>
          {!employeeId ? <p className="text-sm text-muted-foreground">Select an employee to load dependents.</p>
            : dependents.isPending ? <p role="status" className="text-sm">Loading dependents…</p>
              : dependents.error ? <Alert variant="destructive">{dependents.error.message}</Alert>
                : options.length ? <ul className="space-y-3">
                  {options.map(dependent => {
                    const entry = selected[dependent.id]
                    return <li key={dependent.id} className="space-y-2">
                      <label className="flex items-center gap-2">
                        <Checkbox checked={!!entry} onChange={event => {
                          setSelected(previous => {
                            const next = { ...previous }
                            if (event.target.checked) next[dependent.id] = { amount: "0", document: "" }
                            else delete next[dependent.id]
                            return next
                          })
                        }} />
                        {dependent.fullName} ({dependent.relationship})
                      </label>
                      {entry && <div className="grid gap-3 pl-6 sm:grid-cols-2">
                        <label className="grid gap-1">Additional premium for {dependent.fullName}
                          <Input type="number" min="0" step="0.01" value={entry.amount}
                            onChange={event => setSelected(previous => ({
                              ...previous,
                              [dependent.id]: { ...entry, amount: event.target.value },
                            }))} />
                        </label>
                        <label className="grid gap-1">Document reference for {dependent.fullName}
                          <Input maxLength={300} value={entry.document}
                            onChange={event => setSelected(previous => ({
                              ...previous,
                              [dependent.id]: { ...entry, document: event.target.value },
                            }))} />
                        </label>
                      </div>}
                    </li>
                  })}
                </ul> : <p className="text-sm text-muted-foreground">No dependents recorded for this employee.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={mutation.isPending || !published.length}>Create enrollment</Button>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        </div>
      </fieldset>
    </form>
  </Dialog>
}

export function BulkEnrollmentDialog({ company, employees, plans, onClose }: {
  company: string
  employees: BenefitEmployment[]
  plans: BenefitPlan[]
  onClose: () => void
}) {
  const client = useQueryClient()
  const published = plans.filter(plan => plan.status === 2)
  const [planId, setPlanId] = useState(published[0]?.id ?? "")
  const [employeeIds, setEmployeeIds] = useState<string[]>([])
  const [coverageStartDate, setCoverageStartDate] = useState(today())
  const [coverageEndDate, setCoverageEndDate] = useState("")
  const [providerReference, setProviderReference] = useState("")
  const [premiumArrangement, setPremiumArrangement] = useState(1)
  const [employeePremiumAmount, setEmployeePremiumAmount] = useState("0")
  const [employerPremiumAmount, setEmployerPremiumAmount] = useState("0")
  const mutation = useMutation({
    mutationFn: () => api.bulkEnroll(company, {
      planId,
      employeeIds,
      coverageStartDate,
      coverageEndDate: coverageEndDate || null,
      providerReference: providerReference || null,
      premiumArrangement,
      employeePremiumAmount: Number(employeePremiumAmount || 0),
      employerPremiumAmount: Number(employerPremiumAmount || 0),
    }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["benefits", company] })
    },
  })
  const result = mutation.data
  return <Dialog title="Bulk benefit enrollment" size="xl" onClose={onClose}>
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
      {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
      {!published.length && <Alert>Publish a benefit plan before creating enrollments.</Alert>}
      {result && <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
        <p>Enrolled: {result.enrolled.length} employee(s). Failures: {result.failures.length}.</p>
        {result.failures.length > 0 && <ul aria-label="Bulk enrollment failures" className="list-disc pl-5">
          {result.failures.map(failure => <li key={failure.employeeId}>
            {failure.employeeName ?? failure.employeeId}: {failure.message}
          </li>)}
        </ul>}
      </div>}
      <fieldset className="space-y-4" disabled={mutation.isPending}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1">Published plan
            <Select required value={planId} onChange={event => setPlanId(event.target.value)}>
              <option value="">Select plan…</option>
              {published.map(plan => <option key={plan.id} value={plan.id}>
                {plan.code} · {plan.definition.name} (rev {plan.publishedRevision})
              </option>)}
            </Select>
          </label>
          <label className="grid gap-1">Provider reference
            <Input maxLength={150} value={providerReference}
              onChange={event => setProviderReference(event.target.value)} />
          </label>
          <label className="grid gap-1">Coverage start
            <Input required type="date" value={coverageStartDate}
              onChange={event => setCoverageStartDate(event.target.value)} />
          </label>
          <label className="grid gap-1">Coverage end
            <Input type="date" value={coverageEndDate} onChange={event => setCoverageEndDate(event.target.value)} />
          </label>
          <label className="grid gap-1">Premium arrangement
            <Select value={premiumArrangement} onChange={event => setPremiumArrangement(Number(event.target.value))}>
              {Object.entries(PREMIUM_ARRANGEMENTS).map(([value, label]) =>
                <option key={value} value={value}>{label}</option>)}
            </Select>
          </label>
          <label className="grid gap-1">Employee premium
            <Input type="number" min="0" step="0.01" value={employeePremiumAmount}
              onChange={event => setEmployeePremiumAmount(event.target.value)} />
          </label>
          <label className="grid gap-1">Employer premium
            <Input type="number" min="0" step="0.01" value={employerPremiumAmount}
              onChange={event => setEmployerPremiumAmount(event.target.value)} />
          </label>
        </div>
        <div className="space-y-2 rounded-lg border border-border p-3">
          <p className="text-sm font-medium">Employees to enroll</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {employees.map(employee => <li key={employee.employeeId}>
              <label className="flex items-center gap-2">
                <Checkbox checked={employeeIds.includes(employee.employeeId)} onChange={event => {
                  setEmployeeIds(previous => event.target.checked
                    ? [...previous, employee.employeeId]
                    : previous.filter(id => id !== employee.employeeId))
                }} />
                {employee.fullName} ({employee.employeeNumber})
              </label>
            </li>)}
          </ul>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={mutation.isPending || !published.length || !employeeIds.length}>
            Enroll selected employees
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>Close</Button>
        </div>
      </fieldset>
    </form>
  </Dialog>
}

export function EnrollmentDetailDialog({ company, enrollment, manage, onClose }: {
  company: string
  enrollment: BenefitEnrollment
  manage: boolean
  onClose: () => void
}) {
  const client = useQueryClient()
  const [current, setCurrent] = useState(enrollment)
  const [action, setAction] = useState("")
  const [operationId, setOperationId] = useState(() => crypto.randomUUID())
  const [reason, setReason] = useState("")
  const [effectiveDate, setEffectiveDate] = useState("")
  const history = useQuery({
    queryKey: ["benefits", company, "enrollments", current.id, "history"],
    queryFn: ({ signal }) => api.enrollmentHistory(company, current.id, signal),
  })
  const dependents = useQuery({
    queryKey: ["benefits", company, "enrollment-dependents", current.employeeId],
    queryFn: ({ signal }) => api.enrollmentDependents(company, current.employeeId, signal),
    enabled: manage && (current.status === 1 || current.status === 2),
  })
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ["benefits", company] })
  }
  const actionMutation = useMutation({
    mutationFn: () => api.enrollmentAction(company, current.id, action, {
      rowVersion: current.rowVersion,
      reason: reason || null,
      effectiveDate: effectiveDate || null,
      operationId,
    }),
    onSuccess: async updated => {
      setCurrent(updated)
      setAction("")
      setOperationId(crypto.randomUUID())
      setReason("")
      setEffectiveDate("")
      await refresh()
    },
  })
  const availableActions = current.status === 1
    ? [["activate", "Activate"], ["cancel", "Cancel"], ["terminate", "Terminate"]]
    : current.status === 2
      ? [["suspend", "Suspend"], ["expire", "Expire"], ["terminate", "Terminate"]]
      : current.status === 3
        ? [["reactivate", "Reactivate"], ["expire", "Expire"], ["terminate", "Terminate"]]
        : []
  const needsReason = ["suspend", "terminate", "cancel"].includes(action)
  const needsDate = ["expire", "terminate"].includes(action)
  return <Dialog title={"Enrollment · " + current.employeeName + " · " + current.planName} size="xl"
    onClose={onClose}>
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <EnrollmentStatusBadge status={current.status} />
        <span className="text-sm text-muted-foreground">{current.planCode} revision {current.planRevisionNumber}
          {" · "}{current.categoryName} · {current.benefitTypeName}</span>
      </div>
      <dl className="grid gap-2 rounded-lg border border-border p-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Employee</dt><dd>{current.employeeName} ({current.employeeNumber})</dd></div>
        <div><dt className="text-muted-foreground">Coverage</dt>
          <dd>{current.coverageStartDate} to {current.coverageEndDate ?? "open"}</dd></div>
        <div><dt className="text-muted-foreground">Provider reference</dt><dd>{current.providerReference ?? "—"}</dd></div>
        <div><dt className="text-muted-foreground">Premium arrangement</dt>
          <dd>{PREMIUM_ARRANGEMENTS[current.premiumArrangement] ?? "—"}
            {" · "}Employee {current.employeePremiumAmount.toFixed(2)} · Employer {current.employerPremiumAmount.toFixed(2)}</dd></div>
      </dl>

      {manage && (current.status === 1 || current.status === 2) && <EnrollmentEditForm
        key={current.rowVersion} company={company} enrollment={current} updated={async value => {
          setCurrent(value)
          await refresh()
        }} />}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Dependent coverage</h3>
        {current.dependents.length ? <ul aria-label="Enrollment dependents"
          className="divide-y divide-border rounded-lg border border-border">
          {current.dependents.map(dependent => <DependentRow key={dependent.id + ":" + dependent.rowVersion}
            company={company} enrollment={current} dependent={dependent} manage={manage} updated={async value => {
              setCurrent(previous => ({
                ...previous,
                dependents: previous.dependents.map(item => item.id === value.id ? value : item),
              }))
              await refresh()
            }} />)}
        </ul> : <p className="text-sm text-muted-foreground">No dependents covered under this enrollment.</p>}
        {manage && (current.status === 1 || current.status === 2) && <AddDependentForm
          key={current.dependents.map(item => item.organizationDependentId).join(",")}
          company={company} enrollment={current}
          options={(dependents.data ?? []).filter(item => item.isDependent &&
            !current.dependents.some(existing => existing.organizationDependentId === item.id))}
          added={async created => {
            setCurrent(previous => ({ ...previous, dependents: [...previous.dependents, created] }))
            await refresh()
          }} />}
      </section>

      {manage && availableActions.length > 0 && <section className="space-y-3 rounded-lg border border-border p-3">
        <h3 className="text-sm font-semibold">Change status</h3>
        {actionMutation.error && <Alert variant="destructive">{actionMutation.error.message}</Alert>}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1">Action
            <Select value={action} onChange={event => setAction(event.target.value)}>
              <option value="">Select action…</option>
              {availableActions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          </label>
          {needsReason && <label className="grid gap-1">Reason
            <Input required maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} />
          </label>}
          {needsDate && <label className="grid gap-1">Effective date
            <Input type="date" value={effectiveDate} onChange={event => setEffectiveDate(event.target.value)} />
          </label>}
        </div>
        <Button disabled={!action || actionMutation.isPending || (needsReason && !reason.trim())}
          onClick={() => actionMutation.mutate()}>Apply status change</Button>
      </section>}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Enrollment history</h3>
        {history.error && <Alert variant="destructive">{history.error.message}</Alert>}
        {history.isPending ? <p role="status" className="text-sm">Loading history…</p>
          : history.data?.length ? <ul aria-label="Enrollment history"
            className="divide-y divide-border rounded-lg border border-border text-sm">
            {history.data.map(item => <li key={item.id} className="space-y-1 p-3">
              <p className="font-medium">{item.action}
                {item.toStatus ? " → " + (ENROLLMENT_STATUSES[item.toStatus] ?? item.toStatus) : ""}</p>
              <p className="text-muted-foreground">{new Date(item.occurredAtUtc).toLocaleString()}
                {item.reason ? " · " + item.reason : ""}</p>
              {item.details && <p>{item.details}</p>}
            </li>)}
          </ul> : !history.error && <p className="text-sm text-muted-foreground">No history recorded.</p>}
      </section>
    </div>
  </Dialog>
}

function EnrollmentEditForm({ company, enrollment, updated }: {
  company: string
  enrollment: BenefitEnrollment
  updated: (value: BenefitEnrollment) => Promise<void>
}) {
  const [coverageStartDate, setCoverageStartDate] = useState(enrollment.coverageStartDate)
  const [coverageEndDate, setCoverageEndDate] = useState(enrollment.coverageEndDate ?? "")
  const [providerReference, setProviderReference] = useState(enrollment.providerReference ?? "")
  const [premiumArrangement, setPremiumArrangement] = useState(enrollment.premiumArrangement)
  const [employeePremiumAmount, setEmployeePremiumAmount] = useState(String(enrollment.employeePremiumAmount))
  const [employerPremiumAmount, setEmployerPremiumAmount] = useState(String(enrollment.employerPremiumAmount))
  const mutation = useMutation({
    mutationFn: () => api.updateEnrollment(company, enrollment.id, {
      coverageStartDate,
      coverageEndDate: coverageEndDate || null,
      providerReference: providerReference || null,
      premiumArrangement,
      employeePremiumAmount: Number(employeePremiumAmount || 0),
      employerPremiumAmount: Number(employerPremiumAmount || 0),
      rowVersion: enrollment.rowVersion,
    }),
    onSuccess: updated,
  })
  return <form className="space-y-3 rounded-lg border border-border p-3"
    onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    <h3 className="text-sm font-semibold">Enrollment details</h3>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-3" disabled={mutation.isPending}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">Coverage start
          <Input required type="date" value={coverageStartDate}
            onChange={event => setCoverageStartDate(event.target.value)} />
        </label>
        <label className="grid gap-1">Coverage end
          <Input type="date" value={coverageEndDate} onChange={event => setCoverageEndDate(event.target.value)} />
        </label>
        <label className="grid gap-1">Provider reference
          <Input maxLength={150} value={providerReference}
            onChange={event => setProviderReference(event.target.value)} />
        </label>
        <label className="grid gap-1">Premium arrangement
          <Select value={premiumArrangement} onChange={event => setPremiumArrangement(Number(event.target.value))}>
            {Object.entries(PREMIUM_ARRANGEMENTS).map(([value, label]) =>
              <option key={value} value={value}>{label}</option>)}
          </Select>
        </label>
        <label className="grid gap-1">Employee premium
          <Input type="number" min="0" step="0.01" value={employeePremiumAmount}
            onChange={event => setEmployeePremiumAmount(event.target.value)} />
        </label>
        <label className="grid gap-1">Employer premium
          <Input type="number" min="0" step="0.01" value={employerPremiumAmount}
            onChange={event => setEmployerPremiumAmount(event.target.value)} />
        </label>
      </div>
      <Button type="submit" disabled={mutation.isPending}>Save enrollment</Button>
    </fieldset>
  </form>
}

function DependentRow({ company, enrollment, dependent, manage, updated }: {
  company: string
  enrollment: BenefitEnrollment
  dependent: BenefitEnrollmentDependent
  manage: boolean
  updated: (value: BenefitEnrollmentDependent) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  return <li className="space-y-2 p-3 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="font-medium">{dependent.fullName} ({dependent.relationship})</p>
        <p className="text-muted-foreground">Additional premium {dependent.additionalPremiumAmount.toFixed(2)}
          {" · "}Document {dependent.documentReference ?? "—"}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="muted">{VERIFICATION_STATUSES[dependent.verificationStatus] ?? "Unknown"}</Badge>
        {manage && (enrollment.status === 1 || enrollment.status === 2) && <Button variant="outline"
          onClick={() => setEditing(value => !value)}>{editing ? "Close dependent editor" : "Edit dependent"}</Button>}
      </div>
    </div>
    {dependent.verifiedAtUtc && <p className="text-xs text-muted-foreground">
      Verified {new Date(dependent.verifiedAtUtc).toLocaleString()}</p>}
    {editing && <DependentVerificationForm company={company} enrollmentId={enrollment.id}
      dependent={dependent} saved={async value => {
        setEditing(false)
        await updated(value)
      }} />}
  </li>
}

function DependentVerificationForm({ company, enrollmentId, dependent, saved }: {
  company: string
  enrollmentId: string
  dependent: BenefitEnrollmentDependent
  saved: (value: BenefitEnrollmentDependent) => Promise<void>
}) {
  const [verificationStatus, setVerificationStatus] = useState(dependent.verificationStatus)
  const [additionalPremiumAmount, setAdditionalPremiumAmount] = useState(String(dependent.additionalPremiumAmount))
  const [documentReference, setDocumentReference] = useState(dependent.documentReference ?? "")
  const [notes, setNotes] = useState(dependent.notes ?? "")
  const mutation = useMutation({
    mutationFn: () => api.updateEnrollmentDependent(company, enrollmentId, dependent.id, {
      additionalPremiumAmount: Number(additionalPremiumAmount || 0),
      documentReference: documentReference || null,
      verificationStatus,
      notes: notes || null,
      rowVersion: dependent.rowVersion,
    }),
    onSuccess: saved,
  })
  return <form className="space-y-3 rounded-lg border border-border p-3"
    onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-3" disabled={mutation.isPending}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">Verification status
          <Select value={verificationStatus} onChange={event => setVerificationStatus(Number(event.target.value))}>
            {Object.entries(VERIFICATION_STATUSES).map(([value, label]) =>
              <option key={value} value={value}>{label}</option>)}
          </Select>
        </label>
        <label className="grid gap-1">Additional premium
          <Input type="number" min="0" step="0.01" value={additionalPremiumAmount}
            onChange={event => setAdditionalPremiumAmount(event.target.value)} />
        </label>
        <label className="grid gap-1">Document reference
          <Input maxLength={300} value={documentReference}
            onChange={event => setDocumentReference(event.target.value)} />
        </label>
        <label className="grid gap-1">Notes
          <Input maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} />
        </label>
      </div>
      <Button type="submit" disabled={mutation.isPending}>Save dependent</Button>
    </fieldset>
  </form>
}

function AddDependentForm({ company, enrollment, options, added }: {
  company: string
  enrollment: BenefitEnrollment
  options: Awaited<ReturnType<typeof api.enrollmentDependents>>
  added: (value: BenefitEnrollmentDependent) => Promise<void>
}) {
  const [dependentId, setDependentId] = useState("")
  const [additionalPremiumAmount, setAdditionalPremiumAmount] = useState("0")
  const [documentReference, setDocumentReference] = useState("")
  const mutation = useMutation({
    mutationFn: () => api.addEnrollmentDependent(company, enrollment.id, {
      dependentId,
      additionalPremiumAmount: Number(additionalPremiumAmount || 0),
      documentReference: documentReference || null,
    }),
    onSuccess: added,
  })
  if (!options.length) return <p className="text-sm text-muted-foreground">No additional Organization dependents are available.</p>
  return <form className="space-y-3 rounded-lg border border-border p-3"
    onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    <h4 className="text-sm font-medium">Add dependent coverage</h4>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-3" disabled={mutation.isPending}>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1">Organization dependent
          <Select required value={dependentId} onChange={event => setDependentId(event.target.value)}>
            <option value="">Select dependent…</option>
            {options.map(item => <option key={item.id} value={item.id}>
              {item.fullName} ({item.relationship})
            </option>)}
          </Select>
        </label>
        <label className="grid gap-1">Dependent additional premium
          <Input type="number" min="0" step="0.01" value={additionalPremiumAmount}
            onChange={event => setAdditionalPremiumAmount(event.target.value)} />
        </label>
        <label className="grid gap-1">Dependent document reference
          <Input maxLength={300} value={documentReference}
            onChange={event => setDocumentReference(event.target.value)} />
        </label>
      </div>
      <Button type="submit" disabled={mutation.isPending}>Add dependent</Button>
    </fieldset>
  </form>
}
