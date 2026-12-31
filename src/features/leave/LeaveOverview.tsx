import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { leaveAdministrationApi } from "./leave-application-api"

export function LeaveOverview({ company, options }: {
  company: string; options: Awaited<ReturnType<typeof leaveAdministrationApi.options>>
}) {
  const [department, setDepartment] = useState("")
  const [range, setRange] = useState<{ from: string; to: string }>()
  const overview = useQuery({
    queryKey: ["leave-administration", company, "overview", department], retry: false,
    queryFn: ({ signal }) => leaveAdministrationApi.overview(company, department, signal),
  })
  const calendar = useQuery({
    queryKey: ["leave-administration", company, "calendar", department, range], retry: false, enabled: !!range,
    queryFn: ({ signal }) => leaveAdministrationApi.calendar(company, department, range!.from, range!.to, signal),
  })
  const counts = overview.data?.applications
  const balances = overview.data?.balances
  const metrics: [string, number | string][] = counts ? [
    ["Pending applications", counts.pending], ["Approved applications", counts.approved], ["Upcoming approved", counts.upcoming],
    ...(balances ? [
      ["Available days", balances.availableDays], ["Used days", balances.usedDays], ["Utilization", `${balances.utilizationPercent}%`],
      [`Days expiring by ${balances.expiringThrough}`, balances.expiringDays],
    ] as [string, number | string][] : []),
  ] : []

  function viewCalendar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = new FormData(event.currentTarget)
    setRange({ from: String(input.get("from")), to: String(input.get("to")) })
  }

  return <>
    <DirectorySurface title="Leave Overview" toolbar={<div className="w-56">
      <SearchableSelect aria-label="Department" value={department} onValueChange={setDepartment} placeholder="All departments"
        options={(options.departments ?? []).map(item => ({ value: item.id, label: item.name }))} />
    </div>}>
      {overview.error ? <ErrorState className="p-4" message={overview.error.message} onRetry={() => void overview.refetch()} />
        : !counts ? <LoadingState rows={3}>Loading leave overview…</LoadingState>
        : <dl className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map(([label, value]) => <Card key={label} className="p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </Card>)}
        </dl>}
    </DirectorySurface>
    <DirectorySurface title="Leave Calendar" toolbar={<form className="flex flex-wrap items-end gap-2" onSubmit={viewCalendar}>
      <FormField label="Calendar from"><Input name="from" type="date" required defaultValue={options.localToday} /></FormField>
      <FormField label="Calendar through"><Input name="to" type="date" required defaultValue={options.localToday} /></FormField>
      <Button type="submit" variant="outline">View approved leave</Button>
    </form>}>
      {calendar.error ? <ErrorState className="p-4" message={calendar.error.message} onRetry={() => void calendar.refetch()} />
        : calendar.data?.length ? <DirectoryRows label="Approved leave dates"
          rows={calendar.data.map(row => ({ ...row, id: `${row.employeeId}/${row.workDate}` }))}
          columns={[
            { key: "date", label: "Work date", primary: true, cell: row => row.workDate },
            { key: "employee", label: "Employee", cell: row => row.employeeName },
            { key: "days", label: "Leave days", cell: row => row.days },
          ]} /> : <p className="p-4 text-sm text-muted-foreground" role="status">
          {!range ? "Select dates to view approved leave." : calendar.isPending ? "Loading approved leave…" : "No approved leave on these dates."}
        </p>}
    </DirectorySurface>
  </>
}
