import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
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
import { EligibilityBadge, EligibilityReasons } from "./EligibilityDialogs"
import { BulkEnrollmentDialog, EnrollmentDetailDialog, EnrollmentStatusBadge, NewEnrollmentDialog } from "./EnrollmentDialogs"
import { EntitlementsSection } from "./EntitlementsSection"
import { CoverageReviewSection } from "./CoverageReviewSection"
import {
  PREMIUM_ARRANGEMENTS,
  STATUTORY_PROGRAMS,
  VERIFICATION_STATUSES,
  benefitsApi as api,
  type BenefitEmployment,
  type BenefitEnrollment,
  type BenefitStatutoryMembership,
} from "./benefits-api"

export default function EmployeeBenefitsPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const readMemberships = usePermission("benefits.memberships.read")
  const manageMemberships = usePermission("benefits.memberships.manage")
  const readEnrollments = usePermission("benefits.enrollments.read")
  const manageEnrollments = usePermission("benefits.enrollments.manage")
  const readSensitive = usePermission("benefits.sensitive.read")
  const readPlans = usePermission("benefits.plans.read")
  const readEmployees = usePermission("benefits.employees.read")
  const readEntitlements = usePermission("benefits.entitlements.read")
  const manageEntitlements = usePermission("benefits.entitlements.manage")

  return <div className="space-y-6">
    <PageHeader title="Employee Benefits"
      description="Manage employee enrollments, plan eligibility and statutory membership verification metadata." />
    {company ? <Workspace key={company + ":" + generation} company={company}
      readMemberships={readMemberships} manageMemberships={manageMemberships && company === writable}
      readEnrollments={readEnrollments} manageEnrollments={manageEnrollments && company === writable}
      sensitive={readSensitive}
      readPlans={readPlans} readEmployees={readEmployees} readEntitlements={readEntitlements}
      manageEntitlements={manageEntitlements && company === writable} />
      : <Alert>Select one company to view employee benefits.</Alert>}
  </div>
}

function Workspace({ company, readMemberships, manageMemberships, readEnrollments, manageEnrollments, sensitive,
  readPlans, readEmployees, readEntitlements, manageEntitlements }: {
  company: string
  readMemberships: boolean
  manageMemberships: boolean
  readEnrollments: boolean
  manageEnrollments: boolean
  sensitive: boolean
  readPlans: boolean
  readEmployees: boolean
  readEntitlements: boolean
  manageEntitlements: boolean
}) {
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const coverageFilter = params.get("coverage") ?? ""
  const [eligibilityEmployee, setEligibilityEmployee] = useState<BenefitEmployment | null>(null)
  const [membershipEditor, setMembershipEditor] = useState<BenefitStatutoryMembership | null | undefined>(undefined)
  const [newEnrollment, setNewEnrollment] = useState(false)
  const [renewal, setRenewal] = useState<BenefitEnrollment>()
  const [bulkEnrollment, setBulkEnrollment] = useState(false)
  const [detailEnrollment, setDetailEnrollment] = useState<BenefitEnrollment | null>(null)
  const employeesKey = ["benefits", company, "eligibility-employees"]
  const membershipsKey = ["benefits", company, "memberships"]
  const employees = useQuery({
    queryKey: employeesKey,
    queryFn: ({ signal }) => api.eligibilityEmployees(company, signal),
    enabled: readEmployees,
  })
  const memberships = useQuery({
    queryKey: membershipsKey,
    queryFn: ({ signal }) => api.memberships(company, undefined, signal),
    enabled: readMemberships,
  })
  const enrollments = useQuery({
    queryKey: ["benefits", company, "enrollments"],
    queryFn: ({ signal }) => api.enrollments(company, signal),
    enabled: readEnrollments,
  })
  const plans = useQuery({
    queryKey: ["benefits", company, "plans"],
    queryFn: ({ signal }) => api.plans(company, signal),
    enabled: readPlans && (readEnrollments || manageEnrollments),
  })
  const refreshMemberships = () => client.invalidateQueries({ queryKey: ["benefits", company] })
  const error = employees.error || memberships.error || enrollments.error || plans.error
  const publishedPlans = (plans.data ?? []).filter(plan => plan.status === 2)
  const canEnroll = manageEnrollments && !!employees.data?.length && publishedPlans.length > 0
  const filteredEnrollments = (enrollments.data ?? []).filter(row => coverageFilter !== "active" || row.status === 2)
  return <>
    {error && <Alert variant="destructive">{error.message}</Alert>}
    {readEnrollments && <div className="flex justify-end"><Select aria-label="Coverage workspace"
      value={coverageFilter} onChange={e => setParams(e.target.value ? { coverage: e.target.value } : {})}>
      <option value="">All employee benefits</option>
      <option value="active">Active enrollments</option>
      <option value="review">Coverage review</option>
    </Select></div>}
    {readEnrollments && coverageFilter !== "review" && <DirectorySurface title="Benefit enrollments"
      summary="Enroll employees in published plan revisions, record coverage and manage dependent coverage."
      toolbar={canEnroll ? <div className="flex flex-wrap gap-2">
        <Button onClick={() => setNewEnrollment(true)}>New enrollment</Button>
        <Button variant="outline" onClick={() => setBulkEnrollment(true)}>Bulk enrollment</Button>
      </div> : undefined}>
      {enrollments.isPending ? <LoadingState rows={3}>Loading enrollments…</LoadingState>
        : filteredEnrollments.length ? <DirectoryRows label="Benefit enrollments" rows={filteredEnrollments} columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => <>
            {row.employeeName}<div className="text-muted-foreground">{row.employeeNumber}</div></> },
          { key: "plan", label: "Plan", cell: row => <>
            {row.planName}<div className="text-muted-foreground">{row.planCode} rev {row.planRevisionNumber}</div></> },
          { key: "coverage", label: "Coverage", cell: row => row.coverageStartDate + " to " + (row.coverageEndDate ?? "open") },
          { key: "status", label: "Status", cell: row => <EnrollmentStatusBadge status={row.status} /> },
          { key: "provider", label: "Provider reference", cell: row => row.providerReference ?? "—" },
          { key: "premium", label: "Premium", cell: row => <>
            {PREMIUM_ARRANGEMENTS[row.premiumArrangement] ?? "—"}
            <div className="text-muted-foreground">Employee {row.employeePremiumAmount.toFixed(2)} · Employer {row.employerPremiumAmount.toFixed(2)}</div></> },
          { key: "actions", label: "Actions", actions: true, cell: row => <Button variant="outline"
            onClick={() => setDetailEnrollment(row)}>Open enrollment</Button> },
        ]} /> : !enrollments.error && <div className="p-4"><EmptyState title="No benefit enrollments recorded." /></div>}
    </DirectorySurface>}
    {readEntitlements && !coverageFilter && <EntitlementsSection company={company} enrollments={enrollments.data ?? []}
      manage={manageEntitlements} />}
    {readEnrollments && coverageFilter !== "active" && <CoverageReviewSection company={company} enrollments={enrollments.data ?? []}
      manage={manageEnrollments} openEnrollment={setDetailEnrollment}
      renew={canEnroll ? value => { setRenewal(value); setNewEnrollment(true) } : undefined}
      renewablePlanIds={publishedPlans.map(plan => plan.id)} />}
    {readEmployees && !coverageFilter && <DirectorySurface title="Employees and benefit eligibility" summary="Review active employments and discover eligible published plans.">
      {employees.isPending ? <LoadingState rows={3}>Loading employees…</LoadingState>
        : employees.data?.length ? <DirectoryRows label="Employee benefits directory" rows={employees.data.map(employee => ({
          ...employee, id: employee.employeeId,
        }))} columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => <>
            {row.fullName}<div className="text-muted-foreground">{row.employeeNumber}</div></> },
          { key: "department", label: "Department", cell: row => row.departmentName || "—" },
          { key: "position", label: "Position", cell: row => row.positionName || "—" },
          { key: "type", label: "Employment type", cell: row => row.employmentTypeName || "—" },
          { key: "status", label: "Status", cell: row => row.employmentStatusName || "—" },
          { key: "actions", label: "Actions", actions: true, cell: row => <Button variant="outline"
            onClick={() => setEligibilityEmployee(row)}>Check eligibility</Button> },
        ]} /> : !employees.error && <div className="p-4"><EmptyState title="No employees in this company." /></div>}
    </DirectorySurface>}
    {readMemberships && !coverageFilter && <DirectorySurface title="Statutory memberships"
      summary="Metadata-only tracking linked to Organization government IDs. No contribution amounts or rates are calculated."
      toolbar={manageMemberships && employees.data?.length ? <Button onClick={() => setMembershipEditor(null)}>New membership</Button> : undefined}>
      {memberships.isPending ? <LoadingState rows={3}>Loading statutory memberships…</LoadingState>
        : memberships.data?.length ? <DirectoryRows label="Statutory memberships" rows={memberships.data} columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => <>
            {row.employeeName}<div className="text-muted-foreground">{row.employeeNumber}</div></> },
          { key: "program", label: "Program", cell: row => STATUTORY_PROGRAMS[row.program] ?? "—" },
          { key: "governmentId", label: "Government ID", cell: row => <GovernmentIdCell company={company} membership={row} /> },
          { key: "verification", label: "Verification", cell: row => <Badge variant="muted">
            {VERIFICATION_STATUSES[row.verificationStatus] ?? "Unknown"}</Badge> },
          { key: "reference", label: "Registration reference", cell: row => row.registrationReference ?? "—" },
          { key: "actions", label: "Actions", actions: true, cell: row => manageMemberships && <Button variant="outline"
            onClick={() => setMembershipEditor(row)}>Edit membership</Button> },
        ]} /> : !memberships.error && <div className="p-4"><EmptyState title="No statutory memberships recorded." /></div>}
    </DirectorySurface>}
    {eligibilityEmployee && <Dialog title={"Eligible plans · " + eligibilityEmployee.fullName} size="lg"
      onClose={() => setEligibilityEmployee(null)}>
      <EmployeeEligibility company={company} employee={eligibilityEmployee} />
    </Dialog>}
    {membershipEditor !== undefined && <Dialog title={membershipEditor
      ? membershipEditor.employeeName + " · " + (STATUTORY_PROGRAMS[membershipEditor.program] ?? "Membership")
      : "New statutory membership"} size="lg" onClose={() => setMembershipEditor(undefined)}>
      {membershipEditor ? <MembershipEditor company={company} membership={membershipEditor}
        saved={async () => { setMembershipEditor(undefined); await refreshMemberships() }} />
        : <NewMembership company={company} employees={employees.data ?? []}
          saved={async () => { setMembershipEditor(undefined); await refreshMemberships() }} />}
    </Dialog>}
    {newEnrollment && <NewEnrollmentDialog company={company} employees={employees.data ?? []}
      plans={publishedPlans} renewal={renewal} sensitive={sensitive}
      onClose={() => { setNewEnrollment(false); setRenewal(undefined) }} />}
    {bulkEnrollment && <BulkEnrollmentDialog company={company} employees={employees.data ?? []}
      plans={publishedPlans} onClose={() => setBulkEnrollment(false)} />}
    {detailEnrollment && <EnrollmentDetailDialog key={detailEnrollment.id} company={company}
      enrollment={detailEnrollment} manage={manageEnrollments} sensitive={sensitive}
      plan={plans.data?.find(plan => plan.id === detailEnrollment.planId)}
      onClose={() => setDetailEnrollment(null)} />}
  </>
}

function GovernmentIdCell({ company, membership }: { company: string; membership: BenefitStatutoryMembership }) {
  const [number, setNumber] = useState<string>()
  const canReveal = usePermission("benefits.sensitive.read")
  const reveal = useMutation({
    mutationFn: async () => { setNumber((await api.revealMembership(company, membership.id)).number) },
  })
  const display = canReveal && number ? number : membership.governmentIdMasked
  if (!display) return <>Not linked</>
  return <div className="flex flex-wrap items-center gap-2">
    <span>{display}</span>
    {canReveal && <Button variant="outline" disabled={reveal.isPending}
      aria-label={(number ? "Hide" : "Reveal") + " government ID for " + membership.employeeName}
      onClick={() => number ? setNumber(undefined) : reveal.mutate()}>{number ? "Hide" : "Reveal"}</Button>}
    {reveal.error && <span role="alert" className="text-destructive">{reveal.error.message}</span>}
  </div>
}

function EmployeeEligibility({ company, employee }: { company: string; employee: BenefitEmployment }) {
  const plans = useQuery({
    queryKey: ["benefits", company, "eligibility", employee.employeeId],
    queryFn: ({ signal }) => api.eligiblePlans(company, employee.employeeId, signal),
  })
  if (plans.error) return <Alert variant="destructive">{plans.error.message}</Alert>
  if (plans.isPending) return <LoadingState className="p-0">Loading eligible plans…</LoadingState>
  if (!plans.data.length) return <p>No published benefit plans are available for this company.</p>
  return <div className="space-y-3">
    <p className="text-sm text-muted-foreground">{employee.employeeNumber} · {employee.departmentName}
      {" · "}{employee.employmentTypeName} · {employee.employmentStatusName}</p>
    <ul aria-label="Employee eligible plans" className="divide-y divide-border rounded-lg border border-border">
      {plans.data.map(item => <li key={item.plan.id} className="space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-medium">{item.plan.definition.name}</p>
            <p className="text-sm text-muted-foreground">{item.plan.code}</p>
          </div>
          <EligibilityBadge result={item.eligibility} />
        </div>
        <EligibilityReasons result={item.eligibility} />
      </li>)}
    </ul>
  </div>
}

function NewMembership({ company, employees, saved }: {
  company: string
  employees: BenefitEmployment[]
  saved: () => Promise<void>
}) {
  const [employeeId, setEmployeeId] = useState("")
  const [program, setProgram] = useState(1)
  const mutation = useMutation({
    mutationFn: () => api.createMembership(company, employeeId, program),
    onSuccess: saved,
  })
  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-3" disabled={mutation.isPending}>
      <FormField label="Employee">
        <Select required value={employeeId} onChange={event => setEmployeeId(event.target.value)}>
          <option value="">Select employee…</option>
          {employees.map(employee => <option key={employee.employeeId} value={employee.employeeId}>
            {employee.fullName} ({employee.employeeNumber})
          </option>)}
        </Select>
      </FormField>
      <FormField label="Statutory program">
        <Select value={program} onChange={event => setProgram(Number(event.target.value))}>
          {Object.entries(STATUTORY_PROGRAMS).map(([value, label]) =>
            <option key={value} value={value}>{label}</option>)}
        </Select>
      </FormField>
      <p className="text-sm text-muted-foreground">The government ID is linked from the employee's Organization profile when one exists. Verification metadata is maintained after creation.</p>
      <Button type="submit" disabled={mutation.isPending}>Create membership</Button>
    </fieldset>
  </form>
}

function MembershipEditor({ company, membership, saved }: {
  company: string
  membership: BenefitStatutoryMembership
  saved: () => Promise<void>
}) {
  const sensitive = usePermission("benefits.sensitive.read")
  const [verificationStatus, setVerificationStatus] = useState(membership.verificationStatus)
  const [registrationReference, setRegistrationReference] = useState(membership.registrationReference ?? "")
  const [registrationDate, setRegistrationDate] = useState(membership.registrationDate ?? "")
  const [employerCoverageContext, setEmployerCoverageContext] = useState(membership.employerCoverageContext ?? "")
  const [documentReference, setDocumentReference] = useState(membership.documentReference ?? "")
  const [notes, setNotes] = useState(membership.notes ?? "")
  const mutation = useMutation({
    mutationFn: () => api.updateMembership(company, membership.id, {
      verificationStatus,
      registrationReference: registrationReference || null,
      registrationDate: registrationDate || null,
      employerCoverageContext: sensitive ? employerCoverageContext || null : null,
      documentReference: sensitive ? documentReference || null : null,
      notes: sensitive ? notes || null : null,
      rowVersion: membership.rowVersion,
    }),
    onSuccess: saved,
  })
  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <div className="rounded-lg border border-border p-3 text-sm">
      <p>Employee: {membership.employeeName} ({membership.employeeNumber})</p>
      <p>Program: {STATUTORY_PROGRAMS[membership.program] ?? "—"}</p>
      <p>Linked government ID: {membership.governmentIdMasked ?? "Not linked"}</p>
      {membership.verifiedAtUtc && <p>Verified {new Date(membership.verifiedAtUtc).toLocaleString()}</p>}
    </div>
    <fieldset className="space-y-3" disabled={mutation.isPending}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Verification status">
          <Select value={verificationStatus} onChange={event => setVerificationStatus(Number(event.target.value))}>
            {Object.entries(VERIFICATION_STATUSES).map(([value, label]) =>
              <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
        <FormField label="Registration reference">
          <Input maxLength={100} value={registrationReference}
            onChange={event => setRegistrationReference(event.target.value)} />
        </FormField>
        <FormField label="Registration date">
          <Input type="date" value={registrationDate}
            onChange={event => setRegistrationDate(event.target.value)} />
        </FormField>
        {sensitive && <><FormField label="Document reference">
          <Input maxLength={300} value={documentReference}
            onChange={event => setDocumentReference(event.target.value)} />
        </FormField>
        <FormField className="sm:col-span-2" label="Employer coverage context">
          <Input maxLength={500} value={employerCoverageContext}
            onChange={event => setEmployerCoverageContext(event.target.value)} />
        </FormField>
        <FormField className="sm:col-span-2" label="Notes">
          <Input maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} />
        </FormField></>}
      </div>
      <Button type="submit" disabled={mutation.isPending}>Save membership</Button>
    </fieldset>
  </form>
}
