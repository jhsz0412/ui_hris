import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { myOvertimeApi } from "./overtime-api"
import { RequestsWorkspace } from "./OvertimeRequestsPage"
import { MyOvertimeProgress } from "./MyOvertimeProgress"

export default function MyOvertimePage() {
  const companies = useCompanyIds()
  const company = companies.length === 1 ? companies[0] : undefined
  const generation = useCompanyGeneration()
  const write = useWriteCompanyId()
  const files = usePermission("employees.documents.self.read")
  return <div className="space-y-6">
    <PageHeader title="My Overtime" description="File overtime and track approval, verified hours, and compensation." />
    {company ? <div className="space-y-5" key={`${company}:${generation}`}>
      {files && <Link className="text-sm text-primary underline" to="/organization/me">Open my Employee Files</Link>}
      <RequestsWorkspace company={company} manage={write === company} self />
      <RecentOvertime company={company} />
    </div> : <Alert>Select one company to view your overtime.</Alert>}
  </div>
}

function RecentOvertime({ company }: { company: string }) {
  const activity = useQuery({ queryKey: ["overtime", company, "mine", "activity"],
    queryFn: ({ signal }) => myOvertimeApi.activity(company, signal) })
  return <DirectorySurface title="Recent actual overtime and compensation">
    {activity.error ? <ErrorState className="p-4" message={activity.error.message} onRetry={() => void activity.refetch()} />
      : activity.isPending ? <LoadingState rows={3}>Loading overtime history…</LoadingState>
        : activity.data.length ? <DirectoryRows label="Recent actual overtime history"
          rows={activity.data.map(entry => ({ ...entry, id: entry.verificationId }))} columns={[
            { key: "date", label: "Work date", primary: true, cell: entry => entry.workDate },
            { key: "minutes", label: "Approved minutes", cell: entry => entry.approvedMinutes },
            { key: "history", label: "Progress", cell: entry => <MyOvertimeProgress entry={entry} /> },
          ]} /> : <div className="p-4"><EmptyState title="No actual overtime records." /></div>}
  </DirectorySurface>
}
