import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { DirectorySurface } from "@/components/directory/DirectorySurface"
import { ErrorState } from "@/components/ui/error-state"
import { Input } from "@/components/ui/input"
import { LoadingState } from "@/components/ui/loading-state"
import { attendanceApplications } from "./attendance-applications-api"

export function AttendanceExceptionCalendar({ company, today, type, employeeId, departmentId, onDay }: {
  company: string; today: string; type: string; employeeId: string; departmentId: string; onDay: (date: string) => void
}) {
  const [selectedMonth, setMonth] = useState("")
  const month = selectedMonth || today.slice(0, 7)
  const first = new Date(`${month}-01T00:00:00Z`)
  const last = new Date(first)
  last.setUTCMonth(first.getUTCMonth() + 1, 0)
  const from = `${month}-01`
  const to = `${month}-${last.getUTCDate()}`
  const filter = { type, employeeId, departmentId, from, to }
  const overview = useQuery({
    queryKey: ["attendance-applications", company, "overview", filter], retry: false,
    queryFn: ({ signal }) => attendanceApplications.overview(company, filter, signal),
  })
  const counts = new Map(overview.data?.days.map(day => [day.workDate, day.approvedCount]))
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  return <DirectorySurface title="Approved attendance exceptions" toolbar={
    <Input aria-label="Calendar month" type="month" value={month} onChange={event => setMonth(event.target.value)} />
  }>
    {overview.error ? <ErrorState message={overview.error.message} onRetry={() => void overview.refetch()} />
      : !overview.data ? <LoadingState>Loading attendance overview…</LoadingState>
      : <div className="space-y-3 p-3">
        <div className="flex flex-wrap gap-4 text-sm">
          <span><strong>{overview.data.pendingCount}</strong> pending approval</span>
          <span><strong>{overview.data.approvedCount}</strong> approved applications</span>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {weekdays.map(day => <div key={day} className="font-medium">{day}</div>)}
          {Array.from({ length: first.getUTCDay() }, (_, i) => <div key={`empty-${i}`} />)}
          {Array.from({ length: last.getUTCDate() }, (_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, "0")}`
            const count = counts.get(date) ?? 0
            return count > 0
              ? <button type="button" key={date} className="rounded-md border border-primary bg-muted py-2 hover:bg-accent"
                  aria-label={`${date}, ${count} approved exceptions`} onClick={() => onDay(date)}>
                  <span>{i + 1}</span><span className="block text-xs text-muted-foreground">{count} approved</span>
                </button>
              : <div key={date} className="rounded-md border border-border py-2">{i + 1}</div>
          })}
        </div>
      </div>}
  </DirectorySurface>
}
