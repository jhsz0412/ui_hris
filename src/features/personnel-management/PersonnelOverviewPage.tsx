import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { LayoutDashboard } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds } from "@/services/company-context"
import {
  personnelOverviewApi,
  type PersonnelOverviewActivityItem,
  type PersonnelOverviewFilters,
} from "./personnel-overview-api"

const initialFilters: PersonnelOverviewFilters = { withinDays: 30 }

export default function PersonnelOverviewPage() {
  const companyIds = useCompanyIds()
  const companyGeneration = useCompanyGeneration()
  const canReadGroup = usePermission("identity.group.read")
  const [filters, setFilters] = useState(initialFilters)
  const groupMode = companyIds.length > 1
  const canLoad = companyIds.length === 1 || (groupMode && canReadGroup)
  const overviewQuery = useQuery({
    queryKey: ["personnel-overview", companyIds, companyGeneration, filters, groupMode],
    enabled: canLoad,
    queryFn: ({ signal }) => personnelOverviewApi.overview({
      ...filters,
      includeGroupCompanies: groupMode,
    }, signal),
  })
  const overview = overviewQuery.data

  if (!companyIds.length || (groupMode && !canReadGroup)) {
    return (
      <div className="space-y-4">
        <PageHeader title="Personnel Overview" description="Review contract and movement activity for your selected company scope." />
        <EmptyState
          icon={<LayoutDashboard />}
          title={!companyIds.length ? "Select a company" : "Select one company"}
          description={!companyIds.length
            ? "Choose a company in the company selector to view personnel metrics."
            : "Group summaries require group-read access. Select one company to continue."}
        />
      </div>
    )
  }

  const summaryCards = [
    ["Active contracts", overview?.activeContractsCount],
    ["Expiring soon", overview?.upcomingExpirationsCount],
    ["Expired contracts", overview?.expiredContractsCount],
    ["Contract approvals", overview?.pendingContractApprovalsCount],
    ["Movement approvals", overview?.pendingMovementApprovalsCount],
    ["Scheduled movements", overview?.scheduledMovementsCount],
    ["Completed movements", overview?.completedMovementsCount],
    ["Execution failures", overview?.failedMovementsCount],
  ] as const

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personnel Overview"
        description={groupMode
          ? "Company-scoped contract and movement summary across your selected companies."
          : "Monitor contract expirations, approval queues, and employee movement execution."}
      />
      <DirectorySurface
        title="Overview filters"
        toolbar={
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Expiration window</span>
              <Select aria-label="Expiration window" value={String(filters.withinDays ?? 30)}
                onChange={event => setFilters(current => ({ ...current, withinDays: Number(event.target.value) }))}>
                {[7, 14, 30, 60, 90, 180, 365].map(days => <option key={days} value={days}>{days} days</option>)}
              </Select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">From effective date</span>
              <input aria-label="From effective date" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                type="date" value={filters.from ?? ""} onChange={event => setFilters(current => ({ ...current, from: event.target.value || undefined }))} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">To effective date</span>
              <input aria-label="To effective date" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                type="date" value={filters.to ?? ""} onChange={event => setFilters(current => ({ ...current, to: event.target.value || undefined }))} />
            </label>
          </div>
        }
      >
        {overviewQuery.isPending ? <LoadingState rows={3} className="p-5">Loading personnel overview…</LoadingState>
          : overviewQuery.error ? <div className="p-5"><Alert variant="destructive">{overviewQuery.error.message}</Alert></div>
            : (
              <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                {summaryCards.map(([label, value]) => (
                  <section key={label} className="rounded-md border border-border p-4">
                    <h2 className="text-sm text-muted-foreground">{label}</h2>
                    <p className="mt-2 text-2xl font-semibold">{value ?? 0}</p>
                  </section>
                ))}
              </div>
            )}
      </DirectorySurface>

      <DirectorySurface title="Upcoming contract expirations" summary={overview ? `${overview.upcomingExpirations.length} shown` : undefined}>
        {overviewQuery.isError ? <div className="p-5"><Alert variant="destructive">{overviewQuery.error.message}</Alert></div>
          : overviewQuery.isPending ? <LoadingState rows={3} className="p-5">Loading expirations…</LoadingState>
            : overview?.upcomingExpirations.length ? (
              <DirectoryRows
                label="Upcoming contract expirations"
                rows={overview.upcomingExpirations}
                columns={[
                  { key: "contract", label: "Contract", primary: true, cell: item => item.contractNumber },
                  { key: "employee", label: "Employee", cell: item => `${item.employeeNumber} · ${item.employeeName}` },
                  { key: "type", label: "Type", cell: item => item.contractTypeName },
                  { key: "company", label: "Company", cell: item => item.companyName },
                  { key: "end", label: "End date", cell: item => item.endDate },
                  { key: "remaining", label: "Remaining", cell: item => `${item.daysRemaining} days` },
                ]}
              />
            ) : <div className="p-4"><EmptyState title="No contracts expire in this window." /></div>}
      </DirectorySurface>

      <div className="grid gap-6 xl:grid-cols-2">
        <ActivitySurface title="Pending approvals" items={overview?.pendingApprovals ?? []} loading={overviewQuery.isPending} error={overviewQuery.error} />
        <ActivitySurface title="Movement execution failures" items={overview?.executionFailures ?? []} loading={overviewQuery.isPending} error={overviewQuery.error} />
      </div>
      <ActivitySurface title="Recent personnel activity" items={overview?.recentActivity ?? []} loading={overviewQuery.isPending} error={overviewQuery.error} />
    </div>
  )
}

function ActivitySurface({ title, items, loading, error }: {
  title: string
  items: PersonnelOverviewActivityItem[]
  loading: boolean
  error: Error | null
}) {
  return (
    <DirectorySurface title={title}>
      {loading ? <p className="p-5" role="status">Loading {title.toLowerCase()}…</p>
        : error ? <div className="p-5"><Alert variant="destructive">{error.message}</Alert></div>
          : items.length ? (
            <DirectoryRows
              label={title}
              rows={items}
              columns={[
                { key: "reference", label: "Reference", primary: true, cell: item => `${item.kind} · ${item.referenceNumber}` },
                { key: "employee", label: "Employee", cell: item => item.employeeName },
                { key: "company", label: "Company", cell: item => item.companyName },
                { key: "status", label: "Status", cell: item => item.status },
                { key: "effective", label: "Effective", cell: item => item.effectiveDate },
              ]}
            />
          ) : <p className="p-5 text-sm text-muted-foreground">No {title.toLowerCase()} to show.</p>}
    </DirectorySurface>
  )
}
