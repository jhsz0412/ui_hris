import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { usePermission } from "@/features/auth/hooks/use-account"
import { MyOvertimeProgress } from "./MyOvertimeProgress"
import { requestStates } from "./overtime-api"
import { reportingApi } from "./overtime-reporting-api"

export function EmployeeOvertimeHistory({ company, employee, condensed = false, documents = false }: {
  company: string; employee: string; condensed?: boolean; documents?: boolean
}) {
  const requests = usePermission("overtime.requests.read")
  const verification = usePermission("overtime.verification.read")
  const history = useQuery({ queryKey: ["overtime", company, "employee-history", employee],
    queryFn: ({ signal }) => reportingApi.employee(company, employee, signal) })
  if (history.isPending) return <LoadingState className="p-0">Loading overtime history…</LoadingState>
  if (history.error) return <Alert variant="destructive">{history.error.message}</Alert>
  if (!history.data) return null
  const item = history.data
  const filter = new URLSearchParams({ employee })
  return <section className="space-y-3" aria-label="Employee overtime history">
    {condensed && <p className="font-medium">Overtime review</p>}
    <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
      {[
        ["Pending requests", item.open.pendingSubmission + item.open.underApproval],
        ["Awaiting verification", item.open.awaitingVerification],
        ["Verification review", item.open.needsVerificationReview],
        ["Outstanding compensation", item.open.outstandingCompensation],
      ].map(([label, count]) => <div key={label} className="rounded-lg border p-2"><dt>{label}</dt><dd className="font-semibold">{count}</dd></div>)}
    </dl>
    <div className="flex flex-wrap gap-3 text-sm">
      {requests && <Link className="text-primary underline" to={`/overtime/requests?${filter}`}>Open overtime requests</Link>}
      {verification && <Link className="text-primary underline" to={`/overtime/verification?${filter}`}>Open overtime verification</Link>}
      {documents && <Link className="text-primary underline" to={`/organization/employees/${employee}?tab=documents`}>Open Employee Files</Link>}
    </div>
    {!condensed && <>
      <DirectorySurface title="Overtime request history">
        {item.requests.length ? <DirectoryRows label="Overtime request history" rows={item.requests} columns={[
          { key: "date", label: "Work date", primary: true, cell: row => requests
            ? <Link className="text-primary underline" to={`/overtime/requests?${filter}&record=${row.id}`}>{row.workDate}</Link> : row.workDate },
          { key: "status", label: "Status", cell: row => requestStates[row.state] },
          { key: "minutes", label: "Requested minutes", cell: row => row.requestedMinutes },
        ]} /> : <div className="p-4"><EmptyState title="No overtime request history." /></div>}
      </DirectorySurface>
      <DirectorySurface title="Verification and compensation">
        {item.actualWork.length ? <DirectoryRows label="Overtime verification and compensation history"
          rows={item.actualWork.map(row => ({ ...row, id: row.verificationId }))} columns={[
            { key: "date", label: "Work date", primary: true, cell: row => verification
              ? <Link className="text-primary underline" to={`/overtime/verification?${filter}&record=${row.id}`}>{row.workDate}</Link> : row.workDate },
            { key: "approved", label: "Approved minutes", cell: row => row.approvedMinutes },
            { key: "progress", label: "Progress", cell: row => <MyOvertimeProgress entry={row} /> },
          ]} /> : <div className="p-4"><EmptyState title="No actual overtime history." /></div>}
      </DirectorySurface>
    </>}
  </section>
}
