import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { attendanceApplications } from "./attendance-applications-api"

export function CtoAttendancePanel({ company }: { company: string }) {
  const query = useQuery({
    queryKey: ["attendance-cto", company], retry: false,
    queryFn: ({ signal }) => attendanceApplications.cto(company, signal),
  })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <p role="status">Loading CTO credits…</p>
  if (!query.data.length) return <p>No CTO credits have been posted for this employment.</p>
  return <div className="space-y-4">{query.data.map(account => <section key={account.periodId} className="space-y-2">
    <h3 className="font-medium">{account.leaveTypeName} · {account.from} to {account.to}</h3>
    {account.availableHours != null
      ? <p className="text-sm">{account.totalHours} total hours · {account.reservedHours} reserved · {account.availableHours} available</p>
      : <p className="text-sm">{account.availableDays} available days. This period has no single recorded hours conversion.</p>}
    {account.canFile && <Link className="text-primary underline"
      to={`/leave/applications?cto=${account.leaveTypeId}&period=${account.periodId}`}>File CTO in My Leave</Link>}
    <details>
      <summary className="cursor-pointer text-sm">CTO usage</summary>
      <DirectoryRows label="CTO usage" rows={account.transactions} columns={[
        { key: "date", label: "Transaction date", primary: true, cell: row => row.postedAtUtc.slice(0, 10) },
        { key: "source", label: "Overtime reference", cell: row => <span className="break-all">{row.overtimeReference ?? "—"}</span> },
        { key: "type", label: "Type", cell: row => row.type },
        { key: "credit", label: "Credited hours", cell: row => row.creditedHours ?? "—" },
        { key: "used", label: "Used hours", cell: row => row.usedHours ?? "—" },
        { key: "remaining", label: "Remaining hours", cell: row => row.remainingHours ?? "—" },
        { key: "expiry", label: "Expires", cell: row => row.expiresOn ?? "—" },
        { key: "status", label: "Status", cell: row => row.status },
      ]} />
    </details>
  </section>)}</div>
}
