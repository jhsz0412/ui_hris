import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { attendanceApplications, attendanceTypes } from "./attendance-applications-api"

export function EmployeeAttendanceHistory({ company, employee, condensed = false }: {
  company: string; employee: string; condensed?: boolean
}) {
  const history = useQuery({
    queryKey: ["attendance-applications", company, "employee-history", employee],
    retry: false,
    queryFn: ({ signal }) => attendanceApplications.employeeHistory(company, employee, signal),
  })
  const path = `/timekeeping/applications?employee=${encodeURIComponent(employee)}`
  return <DirectorySurface title={condensed ? "Attendance review" : "Attendance application history"}
    toolbar={<Link className="text-sm text-primary underline" to={path}>Open attendance applications</Link>}>
    {history.error ? <ErrorState message={history.error.message} onRetry={() => void history.refetch()} />
      : !history.data ? <LoadingState>Loading attendance history…</LoadingState>
      : <>
        <p className="px-4 py-2 text-sm">{history.data.outstandingCount} outstanding applications</p>
        {!condensed && (history.data.applications.length
          ? <DirectoryRows label="Attendance application history" rows={history.data.applications} columns={[
            { key: "type", label: "Type", primary: true, cell: row =>
              <Link className="text-primary underline" to={`${path}&record=${row.id}`}>
                {attendanceTypes.find(type => type.value === row.type)?.label ?? "Attendance application"}
              </Link> },
            { key: "dates", label: "Work dates", cell: row => row.from === row.to ? row.from : `${row.from} to ${row.to}` },
            { key: "status", label: "Status", cell: row => row.status === "UnderApproval" ? "Under approval" : row.status },
          ]} />
          : <div className="p-4"><EmptyState title="No attendance applications." /></div>)}
      </>}
  </DirectorySurface>
}
