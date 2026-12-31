import { BarList } from "@/components/ui/bar-list"
import { StatCard, StatGrid } from "@/components/ui/stat-card"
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
        <StatGrid className="xl:grid-cols-4">
          <StatCard label="Pending separation requests" value={query.data.pendingRequests} href="/offboarding/requests" />
          <StatCard label="Upcoming effective separations" value={query.data.upcomingSeparations} href="#upcoming" />
          <StatCard label="Active offboarding records" value={query.data.activeCases} href="/offboarding/employees?view=active" />
          <StatCard label="Pending clearance tasks" value={query.data.pendingTasks} href="/offboarding/employees?view=pending" />
          <StatCard label="Overdue clearance tasks" value={query.data.overdueTasks} href="/offboarding/employees?view=overdue" />
          <StatCard label="Completed clearances" value={query.data.completedClearances} href="/offboarding/employees?view=completed" />
          <StatCard label="Executed separations" value={query.data.executedSeparations} href="/offboarding/employees?view=completed" />
          <StatCard label="Unresolved follow-up items" value={query.data.unresolvedFollowUps} href="/offboarding/employees?view=followups" />
        </StatGrid>
        <Card id="upcoming" className="space-y-3 p-4">
          <h2 className="text-base font-semibold">Upcoming effective separations · next 30 days</h2>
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
    <h2 className="text-base font-semibold">{title}</h2>
    {rows.length === 0 ? <p className="text-sm text-muted-foreground">No completed separations in this period.</p>
      : <BarList label={title} items={rows.map(row => ({ label: row.label, value: row.count }))} />}
  </Card>
}
