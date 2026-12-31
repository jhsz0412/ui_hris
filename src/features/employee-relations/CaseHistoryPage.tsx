import { LoadingState } from "@/components/ui/loading-state"
import { useQuery } from "@tanstack/react-query"
import { History } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { employeeRelationsOverviewApi } from "./overview-api"

export default function CaseHistoryPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const history = useQuery({
    queryKey: ["employee-relations-case-history", companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => employeeRelationsOverviewApi.history(companyId!, undefined, signal),
  })
  if (!companyId) return <div className="space-y-6"><PageHeader title="Case History" /><Alert>Select a company to view case history.</Alert></div>
  return (
    <div className="space-y-6">
      <PageHeader title="Case History" description="Chronological authorized Employee Relations timeline." />
      <DirectorySurface title="Timeline">
        {history.isPending ? <LoadingState rows={3} className="p-5">Loading case history…</LoadingState>
          : history.error ? <div className="p-5"><Alert variant="destructive">{history.error.message}</Alert></div>
            : (history.data ?? []).length ? <DirectoryRows label="Case history" rows={history.data ?? []} columns={[
              { key: "date", label: "Occurred", primary: true, cell: item => new Date(item.occurredAtUtc).toLocaleString() },
              { key: "case", label: "Case", cell: item => item.caseNumber },
              { key: "event", label: "Event", cell: item => item.eventType },
              { key: "details", label: "Details", cell: item => item.details },
            ]} /> : <EmptyState icon={<History />} title="No case history" description="No authorized timeline entries match this scope." />}
      </DirectorySurface>
    </div>
  )
}
