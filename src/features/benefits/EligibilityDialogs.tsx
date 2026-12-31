import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import {
  EXCEPTION_TYPES,
  PLAN_STATUS_LABELS,
  benefitsApi as api,
  type BenefitEligibilityException,
  type BenefitEligibilityResult,
  type BenefitPlan,
} from "./benefits-api"

const today = () => new Date().toISOString().slice(0, 10)

export function EligibilityBadge({ result }: { result: BenefitEligibilityResult }) {
  return <Badge variant="muted" className={result.eligible
    ? "w-fit bg-success-subtle text-success-subtle-foreground" : "w-fit"}>
    {result.eligible ? "Eligible" : "Not eligible"}
  </Badge>
}

export function EligibilityReasons({ result }: { result: BenefitEligibilityResult }) {
  return <div className="space-y-1 text-sm">
    <p>Eligible date {result.eligibleDate ?? "—"} · Earliest coverage {result.earliestCoverageDate ?? "—"}
      {result.waitingPeriodDays > 0 ? ` · Waiting period ${result.waitingPeriodDays} day(s)` : ""}</p>
    {result.exceptionApplied && <p>Exception applied: {result.exceptionApplied}</p>}
    {!result.eligible && result.reasons.length > 0 && <ul className="list-disc pl-5 text-xs text-muted-foreground">
      {result.reasons.map(reason => <li key={reason}>{reason}</li>)}
    </ul>}
  </div>
}

export function EligibilityPreviewDialog({ company, plan, onClose }: {
  company: string
  plan: BenefitPlan
  onClose: () => void
}) {
  const [asOf, setAsOf] = useState(today())
  const preview = useQuery({
    queryKey: ["benefits", company, "plans", plan.id, "preview", asOf],
    queryFn: ({ signal }) => api.preview(company, plan.id, asOf, signal),
  })
  const items = preview.data?.items ?? []
  const eligibleCount = items.filter(item => item.result.eligible).length
  return <Dialog title={"Eligibility preview · " + plan.definition.name} size="xl" onClose={onClose}>
    <div className="space-y-4">
      <FormField className="max-w-xs" label="Preview as of">
        <Input type="date" value={asOf} onChange={event => setAsOf(event.target.value)} />
      </FormField>
      {preview.error && <Alert variant="destructive">{preview.error.message}</Alert>}
      {preview.isPending ? <LoadingState className="p-0">Loading eligibility preview…</LoadingState>
        : preview.data && <>
          <p className="text-sm text-muted-foreground">{preview.data.planCode} · {PLAN_STATUS_LABELS[preview.data.planStatus]}
            {" · "}{eligibleCount} of {items.length} employee(s) eligible · Waiting period {preview.data.waitingPeriodDays} day(s)</p>
          {items.length ? <ul aria-label="Eligibility preview results" className="divide-y divide-border rounded-lg border border-border">
            {items.map(item => <li key={item.employment.employeeId} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <div className="min-w-0 text-sm">
                <p className="font-medium">{item.employment.fullName}</p>
                <p className="text-muted-foreground">{item.employment.employeeNumber} · {item.employment.departmentName}
                  {" · "}{item.employment.employmentTypeName} · {item.employment.employmentStatusName}</p>
              </div>
              <div className="min-w-0 space-y-1">
                <EligibilityBadge result={item.result} />
                <EligibilityReasons result={item.result} />
              </div>
            </li>)}
          </ul> : <p>No employees in this company.</p>}
        </>}
    </div>
  </Dialog>
}

export function EligibilityExceptionsDialog({ company, plan, manage, onClose }: {
  company: string
  plan: BenefitPlan
  manage: boolean
  onClose: () => void
}) {
  const client = useQueryClient()
  const [editing, setEditing] = useState<BenefitEligibilityException | null | undefined>(undefined)
  const key = ["benefits", company, "plans", plan.id, "exceptions"]
  const exceptions = useQuery({ queryKey: key, queryFn: ({ signal }) => api.exceptions(company, plan.id, signal) })
  const employees = useQuery({
    queryKey: ["benefits", company, "eligibility-employees"],
    queryFn: ({ signal }) => api.eligibilityEmployees(company, signal),
  })
  const refresh = async () => {
    setEditing(undefined)
    await client.invalidateQueries({ queryKey: ["benefits", company] })
  }
  const error = exceptions.error || employees.error
  return <Dialog title={"Eligibility exceptions · " + plan.definition.name} size="xl" onClose={onClose}>
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error.message}</Alert>}
      {editing !== undefined ? <ExceptionForm company={company} plan={plan}
        exception={editing ?? undefined} employees={employees.data ?? []} saved={refresh}
        cancel={() => setEditing(undefined)} />
        : <>
          {manage && <Button onClick={() => setEditing(null)}>New exception</Button>}
          {exceptions.isPending ? <LoadingState className="p-0">Loading exceptions…</LoadingState>
            : exceptions.data?.length ? <DirectoryRows label="Eligibility exceptions" rows={exceptions.data} columns={[
              { key: "employee", label: "Employee", primary: true, cell: row => <>
                {row.employeeName}<div className="text-muted-foreground">{row.employeeNumber}</div></> },
              { key: "type", label: "Exception", cell: row => EXCEPTION_TYPES[row.exceptionType] ?? "—" },
              { key: "effective", label: "Effective dates", cell: row => row.effectiveFrom + " to " + (row.effectiveTo ?? "open") },
              { key: "reason", label: "Reason", cell: row => row.reason },
              { key: "active", label: "Active", cell: row => row.isActive ? "Active" : "Inactive" },
              { key: "actions", label: "Actions", actions: true, cell: row => manage && <Button variant="outline"
                onClick={() => setEditing(row)}>Edit exception</Button> },
            ]} /> : !exceptions.error && <p>No eligibility exceptions for this plan.</p>}
        </>}
    </div>
  </Dialog>
}

function ExceptionForm({ company, plan, exception, employees, saved, cancel }: {
  company: string
  plan: BenefitPlan
  exception?: BenefitEligibilityException
  employees: Awaited<ReturnType<typeof api.eligibilityEmployees>>
  saved: () => Promise<void>
  cancel: () => void
}) {
  const [employeeId, setEmployeeId] = useState(exception?.employeeId ?? "")
  const [exceptionType, setExceptionType] = useState(exception?.exceptionType ?? 1)
  const [effectiveFrom, setEffectiveFrom] = useState(exception?.effectiveFrom ?? today())
  const [effectiveTo, setEffectiveTo] = useState(exception?.effectiveTo ?? "")
  const [reason, setReason] = useState(exception?.reason ?? "")
  const [isActive, setIsActive] = useState(exception?.isActive ?? true)
  const mutation = useMutation({
    mutationFn: () => api.saveException(company, plan.id, {
      employeeId, exceptionType, effectiveFrom, effectiveTo: effectiveTo || null, reason, isActive,
    }, exception),
    onSuccess: saved,
  })
  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-3" disabled={mutation.isPending}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Employee">
          <Select required disabled={!!exception} value={employeeId} onChange={event => setEmployeeId(event.target.value)}>
            <option value="">Select employee…</option>
            {employees.map(employee => <option key={employee.employeeId} value={employee.employeeId}>
              {employee.fullName} ({employee.employeeNumber})
            </option>)}
          </Select>
        </FormField>
        <FormField label="Exception type">
          <Select value={exceptionType} onChange={event => setExceptionType(Number(event.target.value))}>
            {Object.entries(EXCEPTION_TYPES).map(([value, label]) =>
              <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
        <FormField label="Effective from">
          <Input required type="date" value={effectiveFrom} onChange={event => setEffectiveFrom(event.target.value)} />
        </FormField>
        <FormField label="Effective to">
          <Input type="date" value={effectiveTo} onChange={event => setEffectiveTo(event.target.value)} />
        </FormField>
        <FormField className="sm:col-span-2" label="Reason">
          <Input required maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} />
        </FormField>
      </div>
      <label className="flex items-center gap-2"><Checkbox checked={isActive}
        onChange={event => setIsActive(event.target.checked)} />Exception active</label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={mutation.isPending}>Save exception</Button>
        <Button type="button" variant="outline" onClick={cancel}>Cancel</Button>
      </div>
    </fieldset>
  </form>
}
