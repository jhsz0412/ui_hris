import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { PageHeader } from "@/components/ui/page-header"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { usePermission } from "@/features/auth/hooks/use-account"
import { RequestDetail, RequestEditor } from "./BenefitRequestsPage"
import { EnrollmentStatusBadge } from "./EnrollmentDialogs"
import { benefitsApi as api, PREMIUM_ARRANGEMENTS, REQUEST_STATUSES, REQUEST_TYPES, SETTLEMENT_STATUSES,
  STATUTORY_PROGRAMS, VERIFICATION_STATUSES, type BenefitEnrollment } from "./benefits-api"

const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

export default function MyBenefitsPage() {
  const ids = useCompanyIds()
  const generation = useCompanyGeneration()
  return <div className="space-y-6">
    <PageHeader title="My Benefits" description="View coverage, balances and requests for your selected employment." />
    {ids.length === 1 ? <Workspace key={ids[0] + ":" + generation} company={ids[0]} />
      : <Alert>Select one company to view your benefits.</Alert>}
  </div>
}

function Workspace({ company }: { company: string }) {
  const client = useQueryClient()
  const writable = company === useWriteCompanyId()
  const readFiles = usePermission("employees.documents.self.read")
  const [selected, setSelected] = useState<string>()
  const [editing, setEditing] = useState<string>()
  const [enrollmentId, setEnrollmentId] = useState<string>()
  const query = useQuery({
    queryKey: ["benefits", company, "mine"],
    queryFn: ({ signal }) => api.mine(company, signal),
  })
  const refresh = () => client.invalidateQueries({ queryKey: ["benefits", company, "mine"] })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading your benefits…</LoadingState>
  const mine = query.data
  const request = mine.requests.find(row => row.id === selected)
  const enrollment = mine.enrollments.find(row => row.id === enrollmentId)
  const eligible = mine.plans.filter(row => row.eligibility.eligible)
  const expiring = mine.enrollments.filter(row => row.status === 2 && daysUntil(mine.today, row.coverageEndDate) >= 0 &&
    daysUntil(mine.today, row.coverageEndDate) <= 30)
  const renewals = mine.enrollments.filter(row => row.status === 2 && row.renewalDue &&
    row.renewalDue !== row.coverageEndDate && daysUntil(mine.today, row.renewalDue) <= 30)
  const pending = mine.requests.filter(row => row.status === 2 || row.status === 3)
  const returned = mine.requests.filter(row => row.status === 4)
  return <>
    {expiring.length > 0 && <Alert>{expiring.length} active benefit {expiring.length === 1 ? "coverage ends" : "coverages end"} in the next 30 days.</Alert>}
    {renewals.length > 0 && <Alert>{renewals.length} benefit {renewals.length === 1 ? "renewal is" : "renewals are"} due by the end of the next 30 days.</Alert>}
    {returned.length > 0 && <Alert>{returned.length} {returned.length === 1 ? "request needs" : "requests need"} your attention.</Alert>}
    <DirectorySurface title="Your coverage">
      {mine.enrollments.length ? <DirectoryRows label="Your benefit coverage" rows={mine.enrollments} columns={[
        { key: "plan", label: "Plan", primary: true, cell: row => row.planName },
        { key: "status", label: "Status", cell: row => <EnrollmentStatusBadge status={row.status} /> },
        { key: "dates", label: "Coverage", cell: row => row.coverageStartDate + " to " + (row.coverageEndDate ?? "open") },
        { key: "details", label: "Actions", actions: true, cell: row =>
          <Button variant="outline" onClick={() => setEnrollmentId(row.id)}>Coverage details</Button> },
      ]} /> : <p className="p-4">You have no recorded benefit coverage.</p>}
    </DirectorySurface>
    <DirectorySurface title="Eligible plans">
      {eligible.length ? <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        {eligible.map(row => <li key={row.plan.id} className="rounded-lg border border-border p-3">
          <h3 className="text-base font-medium">{row.plan.definition.name}</h3>
          {row.plan.definition.description && <p className="text-sm text-muted-foreground">{row.plan.definition.description}</p>}
          {row.eligibility.earliestCoverageDate && <p className="text-sm">Coverage from {row.eligibility.earliestCoverageDate}</p>}
        </li>)}
      </ul> : <div className="p-4"><EmptyState title="There are no eligible published plans for this employment." /></div>}
    </DirectorySurface>
    <DirectorySurface title="Your entitlements">
      {mine.entitlements.length ? <DirectoryRows label="Your benefit balances" rows={mine.entitlements} columns={[
        { key: "name", label: "Entitlement", primary: true, cell: row => <>{row.name}
          <div className="text-muted-foreground">{row.planName} · {row.unit === 1 ? row.currency ?? "PHP" : "Quantity"}</div></> },
        { key: "available", label: "Available", cell: row => number.format(row.totalAvailable) },
        { key: "reserved", label: "Reserved", cell: row => number.format(row.totalReserved) },
        { key: "utilized", label: "Utilized", cell: row => number.format(row.totalUtilized) },
      ]} /> : <p className="p-4">You have no recorded entitlement balances.</p>}
    </DirectorySurface>
    <DirectorySurface title="Statutory verification"
      toolbar={<Link className="text-sm underline" to="/account">Review your employee profile</Link>}>
      {mine.memberships.length ? <DirectoryRows label="Your statutory memberships" rows={mine.memberships} columns={[
        { key: "program", label: "Program", primary: true, cell: row => STATUTORY_PROGRAMS[row.program] },
        { key: "status", label: "Verification", cell: row =>
          <Badge variant="muted">{VERIFICATION_STATUSES[row.verificationStatus]}</Badge> },
        { key: "reference", label: "Masked ID", cell: row => row.governmentIdMasked ?? "—" },
      ]} /> : <div className="p-4"><EmptyState title="No statutory verification records are available." /></div>}
    </DirectorySurface>
    <DirectorySurface title="Your requests" summary={pending.length ? pending.length + " awaiting approval" : undefined}
      toolbar={<div className="flex items-center gap-3">
        {readFiles && <Link className="text-sm underline" to="/account#employee-files">Employee Files</Link>}
        {writable && (eligible.length > 0 || mine.enrollments.length > 0) &&
          <Button onClick={() => setEditing(crypto.randomUUID())}>New request</Button>}
      </div>}>
      {mine.requests.length ? <DirectoryRows label="Your benefit requests" rows={mine.requests} columns={[
        { key: "plan", label: "Plan", primary: true, cell: row => row.planName },
        { key: "type", label: "Request type", cell: row => REQUEST_TYPES[row.kind] },
        { key: "status", label: "Status", cell: row => REQUEST_STATUSES[row.status] },
        { key: "settlement", label: "Settlement", cell: row => SETTLEMENT_STATUSES[row.settlementStatus] },
        { key: "details", label: "Actions", actions: true, cell: row =>
          <Button variant="outline" onClick={() => setSelected(row.id)}>Open request</Button> },
      ]} /> : <p className="p-4">You have no benefit requests.</p>}
    </DirectorySurface>
    {enrollment && <CoverageDetails company={company} row={enrollment} close={() => setEnrollmentId(undefined)} />}
    {request && !editing && <RequestDetail key={request.id} row={request} company={company} self manage={writable}
      settle={false} edit={() => setEditing(request.id)} close={() => setSelected(undefined)} refresh={refresh} />}
    {editing && <RequestEditor key={editing} company={company} id={editing} row={request?.id === editing ? request : undefined}
      employees={[]} mine={mine} close={() => setEditing(undefined)}
      saved={async () => { await refresh(); setSelected(editing); setEditing(undefined) }} />}
  </>
}

function daysUntil(today: string, end: string | null) {
  return end ? (Date.parse(end) - Date.parse(today)) / 86_400_000 : Infinity
}

function CoverageDetails({ company, row, close }: { company: string; row: BenefitEnrollment; close: () => void }) {
  const history = useQuery({
    queryKey: ["benefits", company, "mine", "coverage", row.id],
    queryFn: ({ signal }) => api.myEnrollmentHistory(company, row.id, signal),
  })
  return <Dialog title={row.planName} size="lg" onClose={close}>
    <div className="space-y-3">
      <p>{row.coverageStartDate} to {row.coverageEndDate ?? "open"}</p>
      {row.renewalDue && <p>Renewal due {row.renewalDue}</p>}
      <p>{PREMIUM_ARRANGEMENTS[row.premiumArrangement]} · Employee {number.format(row.employeePremiumAmount)}
        {" · "}Employer {number.format(row.employerPremiumAmount)}</p>
      {row.providerName && <p>Provider {row.providerName}</p>}
      {row.providerReference && <p>Membership reference {row.providerReference}</p>}
      {row.dependents.length > 0 && <DirectoryRows label="Dependent coverage" rows={row.dependents} columns={[
        { key: "name", label: "Dependent", primary: true, cell: item => item.fullName },
        { key: "relationship", label: "Relationship", cell: item => item.relationship },
        { key: "coverage", label: "Coverage", cell: item =>
          (item.coverageStartDate ?? row.coverageStartDate) + " to " + ((item.coverageEndDate ?? row.coverageEndDate) ?? "open") },
        { key: "limit", label: "Coverage limit", cell: item =>
          item.coverageLimit != null ? number.format(item.coverageLimit) : "Plan limit" },
        { key: "verification", label: "Verification", cell: item => VERIFICATION_STATUSES[item.verificationStatus] },
      ]} />}
      {history.error && <Alert variant="destructive">{history.error.message}</Alert>}
      {!!history.data?.length && <ol aria-label="Your coverage history" className="space-y-1">
        {history.data.map(item => <li key={item.id}>{item.action} · {new Date(item.occurredAtUtc).toLocaleDateString()}
          {item.details ? " · " + item.details : ""}</li>)}
      </ol>}
    </div>
  </Dialog>
}
