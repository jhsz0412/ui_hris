import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useQuery } from "@tanstack/react-query"
import { LayoutDashboard } from "lucide-react"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { employeeRelationsOverviewApi } from "./overview-api"

export default function OverviewPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const overview = useQuery({
    queryKey: ["employee-relations-overview", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => employeeRelationsOverviewApi.overview(companyId!, signal),
  })
  if (!companyId) return <div className="space-y-6"><PageHeader title="Employee Relations Overview" /><EmptyState icon={<LayoutDashboard />} title="Select a company" description="Choose a company to view authorized summaries." /></div>
  const data = overview.data
  const cards = [
    ["Reported incidents", data?.reportedIncidents],
    ["Open cases", data?.openCases],
    ["Pending NTE responses", data?.pendingNteResponses],
    ["Overdue responses", data?.overdueNteResponses],
    ["Ongoing investigations", data?.ongoingInvestigations],
    ["Pending decisions", data?.pendingDecisions],
    ["Scheduled actions", data?.scheduledActions],
    ["Closed cases", data?.closedCases],
  ] as const
  return (
    <div className="space-y-6">
      <PageHeader title="Employee Relations Overview" description="Authorized summary cards for incidents, cases, due-process deadlines and actions." />
      {overview.isPending ? <LoadingState className="p-0">Loading overview…</LoadingState>
        : overview.error ? <ErrorState className="p-4" message={overview.error.message} onRetry={() => void overview.refetch()} />
          : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(([label, value]) => <section key={label} className="rounded-md border border-border p-4">
              <h2 className="text-sm text-muted-foreground">{label}</h2>
              <p className="mt-2 text-2xl font-semibold">{value ?? 0}</p>
            </section>)}
          </div>}
    </div>
  )
}
