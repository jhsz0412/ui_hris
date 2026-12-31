import { LoadingState } from "@/components/ui/loading-state"
import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { History } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useCompanyGeneration, useCompanyIds } from "@/services/company-context"
import { personnelOverviewApi, type EmploymentHistoryFilters } from "./personnel-overview-api"

export default function EmploymentHistoryPage() {
  const companyIds = useCompanyIds()
  const companyGeneration = useCompanyGeneration()
  const [filters, setFilters] = useState<EmploymentHistoryFilters>({})
  const [search, setSearch] = useState("")
  const companyId = companyIds.length === 1 ? companyIds[0] : null
  const historyQuery = useQuery({
    queryKey: ["personnel-history", companyId, companyGeneration, filters],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => personnelOverviewApi.history(filters, signal),
  })
  const rows = useMemo(() => (historyQuery.data ?? []).filter(entry => {
    const term = search.trim().toLocaleLowerCase()
    return !term || [
      entry.employeeName,
      entry.employeeNumber,
      entry.companyName,
      entry.source,
      entry.eventType,
      entry.title,
      entry.details,
      entry.departmentName ?? "",
    ].some(value => value.toLocaleLowerCase().includes(term))
  }), [historyQuery.data, search])

  if (!companyId) {
    return (
      <div className="space-y-4">
        <PageHeader title="Employment History" description="Read-only timeline of organization, contract, and movement events." />
        <EmptyState icon={<History />} title="Select a single company" description="Choose one company in the company selector to browse its employment history." />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Employment History" description="A read-only chronological view of organization assignments, contracts, and completed movements." />
      <DirectorySurface
        title="History"
        summary={historyQuery.data ? `${rows.length} events` : undefined}
        toolbar={
          <div className="grid gap-3 sm:grid-cols-4">
            <SearchInput label="Search history" value={search} onChange={setSearch} placeholder="Search employee, event, department..." />
            <Select aria-label="Filter by history source" value={filters.source ?? ""}
              onChange={event => setFilters(current => ({ ...current, source: event.target.value || undefined }))}>
              <option value="">All sources</option>
              <option value="Organization">Organization</option>
              <option value="Contract">Contract</option>
              <option value="Movement">Movement</option>
            </Select>
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Effective from</span>
              <input aria-label="Effective from" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                type="date" value={filters.from ?? ""} onChange={event => setFilters(current => ({ ...current, from: event.target.value || undefined }))} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-xs text-muted-foreground">Effective to</span>
              <input aria-label="Effective to" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                type="date" value={filters.to ?? ""} onChange={event => setFilters(current => ({ ...current, to: event.target.value || undefined }))} />
            </label>
          </div>
        }
      >
        {historyQuery.isPending ? <LoadingState rows={3} className="p-5">Loading employment history…</LoadingState>
          : historyQuery.error ? <div className="p-5"><Alert variant="destructive">{historyQuery.error.message}</Alert></div>
            : rows.length ? (
              <DirectoryRows
                label="Employment history"
                rows={rows}
                columns={[
                  { key: "effective", label: "Effective date", primary: true, cell: item => item.effectiveDate },
                  { key: "employee", label: "Employee", cell: item => `${item.employeeNumber} · ${item.employeeName}` },
                  { key: "event", label: "Event", cell: item => item.eventType },
                  { key: "title", label: "Record", cell: item => item.title },
                  { key: "department", label: "Department", cell: item => item.departmentName ?? "—" },
                  { key: "source", label: "Source", cell: item => item.source },
                  { key: "details", label: "Details", cell: item => item.details },
                ]}
              />
            ) : <div className="p-4"><EmptyState title="No employment history matches these filters." /></div>}
      </DirectorySurface>
    </div>
  )
}
