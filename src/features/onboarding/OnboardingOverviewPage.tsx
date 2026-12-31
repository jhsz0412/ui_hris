import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { onboardingApi as api } from "./onboarding-api"

export default function OnboardingOverviewPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const write = useWriteCompanyId()
  const manage = usePermission("onboarding.employees.manage")
  const query = useQuery({
    queryKey: ["onboarding", company, "overview"], enabled: !!company,
    queryFn: ({ signal }) => api.overview(company!, signal),
  })

  return <div className="space-y-6">
    <PageHeader title="Onboarding Overview" />
    {!company ? <Alert>Select one company to view its onboarding overview.</Alert>
      : query.isPending ? <LoadingState className="p-0">Loading onboarding overview…</LoadingState>
      : query.error ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} />
      : <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Metric label="New hires awaiting onboarding" value={query.data.awaiting} filter={manage && company === write ? "view=new" : undefined} />
          <Metric label="Active records" value={query.data.active} filter="status=active" />
          <Metric label="Completed records" value={query.data.completed} filter="status=completed" />
          <Metric label="Pending tasks" value={query.data.pendingTasks} filter="status=pending" />
          <Metric label="Overdue tasks" value={query.data.overdueTasks} filter="status=overdue" />
        </div>
        <Card className="space-y-3 p-4">
          <h2 className="font-semibold">Targets due within 7 days</h2>
          {query.data.approaching.length === 0 ? <p className="text-sm text-muted-foreground">No active records are due within 7 days.</p>
            : <ul className="divide-y">{query.data.approaching.map(record => <li key={record.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link className="font-medium underline" to={"/onboarding/employees?record=" + record.id}>{record.employeeName ?? "Employee record"}</Link>
              <span className="text-sm text-muted-foreground">{record.targetDate} · {record.pendingTasks} pending</span>
            </li>)}</ul>}
        </Card>
      </div>}
  </div>
}

function Metric({ label, value, filter }: { label: string; value: number; filter?: string }) {
  return <Card className="p-4">
    <p className="text-2xl font-semibold tabular-nums">{value}</p>
    {filter ? <Link className="text-sm underline" to={"/onboarding/employees?" + filter}>{label}</Link>
      : <p className="text-sm text-muted-foreground">{label}</p>}
  </Card>
}
