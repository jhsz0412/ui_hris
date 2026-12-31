import { LoadingState } from "@/components/ui/loading-state"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { PageHeader } from "@/components/ui/page-header"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import Checklist from "./Checklist"
import { onboardingApi as api, type OnboardingRecord } from "./onboarding-api"

export default function MyOnboardingPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writeCompany = useWriteCompanyId()
  return <div className="space-y-6">
    <PageHeader title="My Onboarding" />
    {company ? <MyRecords key={company + ":" + generation} company={company} writable={company === writeCompany} />
      : <Alert>Select one company to view your onboarding.</Alert>}
  </div>
}

function MyRecords({ company, writable }: { company: string; writable: boolean }) {
  const client = useQueryClient()
  const key = ["onboarding", company, "mine"]
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api.mine(company, signal) })
  if (query.isPending) return <LoadingState className="p-0">Loading your onboarding…</LoadingState>
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (!query.data.length) return <p>No onboarding is assigned to your company employment.</p>

  return <div className="grid gap-4">{query.data.map(record => <article key={record.id} className="space-y-4 rounded-lg border bg-card p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-base font-semibold">{record.templateName}</h2>
        <p className="text-sm text-muted-foreground">Started {record.startDate} · Target {record.targetDate}</p></div>
      <p className="text-sm">{record.status.replace(/([a-z])([A-Z])/g, "$1 $2")}</p>
    </div>
    <Checklist record={record} company={company} self manage={false} canAct={writable} employeeId={record.employeeId}
      changed={async updated => {
        client.setQueryData<OnboardingRecord[]>(key, current => current?.map(item => item.id === updated.id ? updated : item))
        await client.invalidateQueries({ queryKey: key })
      }} />
  </article>)}</div>
}
