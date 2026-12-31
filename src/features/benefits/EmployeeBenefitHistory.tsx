import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { usePermission } from "@/features/auth/hooks/use-account"
import { PerformancePrint as PrintableReport } from "@/features/performance/PerformancePrint"
import { EnrollmentDetailDialog, EnrollmentStatusBadge } from "./EnrollmentDialogs"
import { RequestDetail } from "./BenefitRequestsPage"
import { benefitsApi as api, ENROLLMENT_STATUSES, REQUEST_STATUSES, SETTLEMENT_STATUSES, STATUTORY_PROGRAMS,
  VERIFICATION_STATUSES, type BenefitEnrollment, type BenefitRequest } from "./benefits-api"

export function EmployeeBenefitHistory({ company, employee, canReadDocuments }: {
  company: string
  employee: string
  canReadDocuments: boolean
}) {
  const readEnrollments = usePermission("benefits.enrollments.read")
  const readSensitive = usePermission("benefits.sensitive.read")
  const readEntitlements = usePermission("benefits.entitlements.read")
  const readMemberships = usePermission("benefits.memberships.read")
  const readRequests = usePermission("benefits.requests.read")
  const [enrollment, setEnrollment] = useState<BenefitEnrollment>()
  const [request, setRequest] = useState<BenefitRequest>()
  const key = ["benefits", company, "employee-history", employee]
  const enrollments = useQuery({ queryKey: [...key, "enrollments"], enabled: readEnrollments,
    queryFn: ({ signal }) => api.enrollments(company, signal, employee) })
  const entitlements = useQuery({ queryKey: [...key, "entitlements"], enabled: readEntitlements,
    queryFn: ({ signal }) => api.entitlements(company, signal, employee) })
  const memberships = useQuery({ queryKey: [...key, "memberships"], enabled: readMemberships,
    queryFn: ({ signal }) => api.memberships(company, employee, signal) })
  const requests = useQuery({ queryKey: [...key, "requests"], enabled: readRequests,
    queryFn: ({ signal }) => api.requests(company, signal, employee) })
  const error = enrollments.error ?? entitlements.error ?? memberships.error ?? requests.error
  const files = "/organization/employees/" + employee + "?tab=documents"
  return <div className="space-y-4">
    {error && <Alert variant="destructive">{error.message}</Alert>}
    {!readEnrollments && !readEntitlements && !readMemberships && !readRequests &&
      <Alert>Benefit history requires access to the relevant Benefits workspace.</Alert>}
    {readEnrollments && <DirectorySurface title="Benefit enrollment history" toolbar={enrollments.data?.length
      ? <PrintableReport title={"Benefit enrollments · " + enrollments.data[0].employeeName} label="Print enrollment summary">
        <ul>{enrollments.data.map(row => <li key={row.id}>{row.planName} · {ENROLLMENT_STATUSES[row.status]}
          {" · "}{row.coverageStartDate} to {row.coverageEndDate ?? "open"}</li>)}</ul>
      </PrintableReport> : undefined}>
      {enrollments.isPending && <LoadingState rows={3}>Loading coverage history…</LoadingState>}
      {enrollments.data?.length === 0 && <div className="p-4"><EmptyState title="No benefit enrollments recorded." /></div>}
      {!!enrollments.data?.length && <DirectoryRows label="Employee benefit enrollment history" rows={enrollments.data} columns={[
        { key: "plan", label: "Plan", primary: true, cell: row => row.planName },
        { key: "coverage", label: "Coverage", cell: row => row.coverageStartDate + " to " + (row.coverageEndDate ?? "open") },
        { key: "status", label: "Status", cell: row => <EnrollmentStatusBadge status={row.status} /> },
        { key: "actions", label: "Actions", actions: true, cell: row =>
          <Button variant="outline" onClick={() => setEnrollment(row)}>Open coverage history</Button> },
      ]} />}
    </DirectorySurface>}
    {readEntitlements && <DirectorySurface title="Entitlement history" toolbar={entitlements.data?.length
      ? <PrintableReport title={"Benefit utilization · " + entitlements.data[0].employeeName} label="Print employee utilization">
        {entitlements.data.map(row => <section key={row.id}>
          <h3 className="text-base">{row.name}</h3>
          <ul>{row.periods.map(period => <li key={period.id}>{period.periodStartDate} to {period.periodEndDate}
            {" · Used "}{period.utilizedAmount} · Reserved {period.reservedAmount} · Available {period.availableAmount}</li>)}</ul>
        </section>)}
      </PrintableReport> : undefined}>
      {entitlements.isPending && <LoadingState rows={3}>Loading entitlement history…</LoadingState>}
      {entitlements.data?.length === 0 && <div className="p-4"><EmptyState title="No entitlement history recorded." /></div>}
      {!!entitlements.data?.length && <DirectoryRows label="Employee entitlement history" rows={entitlements.data} columns={[
        { key: "name", label: "Entitlement", primary: true, cell: row => row.name },
        { key: "balance", label: "Available", cell: row => row.totalAvailable },
        { key: "utilization", label: "Lifetime utilized", cell: row => row.periods.reduce((sum, period) => sum + period.utilizedAmount, 0) },
      ]} />}
    </DirectorySurface>}
    {readMemberships && <DirectorySurface title="Statutory membership verification">
      {memberships.isPending && <LoadingState rows={3}>Loading statutory verification…</LoadingState>}
      {memberships.data?.length === 0 && <div className="p-4"><EmptyState title="No statutory memberships recorded." /></div>}
      {!!memberships.data?.length && <DirectoryRows label="Employee statutory membership verification" rows={memberships.data} columns={[
        { key: "program", label: "Program", primary: true, cell: row => STATUTORY_PROGRAMS[row.program] },
        { key: "status", label: "Verification", cell: row => VERIFICATION_STATUSES[row.verificationStatus] },
        { key: "government-id", label: "Masked ID", cell: row => row.governmentIdMasked ?? "—" },
      ]} />}
    </DirectorySurface>}
    {readRequests && <DirectorySurface title="Benefit claims and requests"
      toolbar={canReadDocuments ? <Link className="text-sm underline" to={files}>Employee Files</Link> : undefined}>
      {requests.isPending && <LoadingState rows={3}>Loading benefit requests…</LoadingState>}
      {requests.data?.length === 0 && <div className="p-4"><EmptyState title="No benefit requests recorded." /></div>}
      {!!requests.data?.length && <DirectoryRows label="Employee benefit requests" rows={requests.data} columns={[
        { key: "plan", label: "Plan", primary: true, cell: row => row.planName },
        { key: "status", label: "Approval", cell: row => REQUEST_STATUSES[row.status] },
        { key: "value", label: "Approved amount", cell: row => row.approvedAmount ?? "—" },
        { key: "settlement", label: "Settlement", cell: row => SETTLEMENT_STATUSES[row.settlementStatus] },
        { key: "actions", label: "Actions", actions: true, cell: row =>
          <Button variant="outline" onClick={() => setRequest(row)}>Open request history</Button> },
      ]} />}
    </DirectorySurface>}
    {enrollment && <EnrollmentDetailDialog company={company} enrollment={enrollment} manage={false}
      sensitive={readSensitive} onClose={() => setEnrollment(undefined)} />}
    {request && <RequestDetail company={company} row={request} manage={false} settle={false}
      close={() => setRequest(undefined)} refresh={async () => { await requests.refetch() }} />}
  </div>
}
