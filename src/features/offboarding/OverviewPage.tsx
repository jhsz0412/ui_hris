import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/components/ui/page-header"
import { useCompanyIds } from "@/services/company-context"
import { casesApi as api, type OffboardingCount, type OffboardingOverviewItem } from "./case-api"

export default function OffboardingOverviewPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const query = useQuery({
    queryKey: ["offboarding", company, "overview"],
    enabled: !!company,
    queryFn: ({ signal }) => api.overview(company!, signal),
  })

  return <div className="space-y-6">
    <PageHeader title="Offboarding Overview" />
    {!company ? <Alert>Select one company to view its offboarding overview.</Alert>
      : query.isPending ? <LoadingState className="p-0">Loading offboarding overview…</LoadingState>
      : query.error ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} />
      : <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Pending separation requests" value={query.data.pendingRequests} href="/offboarding/requests" />
          <Metric label="Upcoming effective separations" value={query.data.upcomingSeparations} href="#upcoming" />
          <Metric label="Active offboarding records" value={query.data.activeCases} href="/offboarding/employees?view=active" />
          <Metric label="Pending clearance tasks" value={query.data.pendingTasks} href="/offboarding/employees?view=pending" />
          <Metric label="Overdue clearance tasks" value={query.data.overdueTasks} href="/offboarding/employees?view=overdue" />
          <Metric label="Completed clearances" value={query.data.completedClearances} href="/offboarding/employees?view=completed" />
          <Metric label="Executed separations" value={query.data.executedSeparations} href="/offboarding/employees?view=completed" />
          <Metric label="Unresolved follow-up items" value={query.data.unresolvedFollowUps} href="/offboarding/employees?view=followups" />
        </div>
        <Card id="upcoming" className="space-y-3 p-4">
          <h2 className="font-semibold">Upcoming effective separations · next 30 days</h2>
          {query.data.upcoming.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming effective separations.</p>
            : <ul className="divide-y">{query.data.upcoming.map(item => <Upcoming key={item.source + item.id} item={item} />)}</ul>}
        </Card>
        <div className="grid gap-4 lg:grid-cols-3">
          <CountCard title="Completed separations by type · 12 months" rows={query.data.byType} />
          <CountCard title="Completed separations by department · 12 months" rows={query.data.byDepartment} />
          <CountCard title="Completed separations by month · 12 months" rows={query.data.byPeriod} />
        </div>
      </div>}
  </div>
}

function Metric({ label, value, href }: { label: string; value: number; href: string }) {
  return <Card className="p-4">
    <p className="text-2xl font-semibold tabular-nums">{value}</p>
    <Link className="text-sm underline" to={href}>{label}</Link>
  </Card>
}

function Upcoming({ item }: { item: OffboardingOverviewItem }) {
  const href = item.source === "Case"
    ? "/offboarding/employees?record=" + item.id
    : "/offboarding/requests?request=" + item.id
  return <li className="flex flex-wrap items-center justify-between gap-2 py-2">
    <Link className="font-medium underline" to={href}>{item.employeeName}</Link>
    <span className="text-sm text-muted-foreground">{item.effectiveDate} · {item.status}
      {item.pendingTasks > 0 && ` · ${item.pendingTasks} pending task(s)`}</span>
  </li>
}

function CountCard({ title, rows }: { title: string; rows: OffboardingCount[] }) {
  return <Card className="space-y-3 p-4">
    <h2 className="font-semibold">{title}</h2>
    {rows.length === 0 ? <p className="text-sm text-muted-foreground">No completed separations in this period.</p>
      : <ul className="space-y-1">{rows.map(row => <li key={row.label} className="flex justify-between gap-3 text-sm">
        <span>{row.label}</span><span className="font-medium tabular-nums">{row.count}</span>
      </li>)}</ul>}
  </Card>
}
