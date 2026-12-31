import { LoadingState } from "@/components/ui/loading-state"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { PageHeader } from "@/components/ui/page-header"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import ClearanceChecklist from "./ClearanceChecklist"
import ExitInterviewPanel from "./ExitInterviewPanel"
import type { OffboardingCase } from "./case-api"
import { myOffboardingApi as api } from "./my-offboarding-api"

export default function MyOffboardingPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writeCompany = useWriteCompanyId()
  return <div className="space-y-6">
    <PageHeader title="My Offboarding" />
    {company ? <MyRecords key={company + ":" + generation} company={company} writable={company === writeCompany} />
      : <Alert>Select one company to view your offboarding.</Alert>}
  </div>
}

function MyRecords({ company, writable }: { company: string; writable: boolean }) {
  const client = useQueryClient()
  const key = ["offboarding", company, "mine"]
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => api.mine(company, signal) })
  if (query.isPending) return <LoadingState className="p-0">Loading your offboarding…</LoadingState>
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (!query.data.length) return <p>No offboarding is assigned to your company employment.</p>

  async function changed(updated: OffboardingCase) {
    client.setQueryData<OffboardingCase[]>(key, current => current?.map(item => item.id === updated.id ? updated : item))
    await client.invalidateQueries({ queryKey: key })
  }

  return <div className="grid gap-4">{query.data.map(record => {
    const pending = record.tasks.filter(task => !["Completed", "Waived"].includes(task.status)).length
    return <article key={record.id} className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{record.templateName}</h2>
          <p className="text-sm text-muted-foreground">
            Last working day {record.lastWorkingDay} · Effective {record.effectiveDate} · Clearance target {record.targetDate}
          </p>
        </div>
        <div className="text-right text-sm">
          <p className="font-medium">{record.status.replace(/([a-z])([A-Z])/g, "$1 $2")}</p>
          {record.status === "Open" && <p className={record.overdueTasks > 0 ? "text-destructive" : "text-muted-foreground"}>
            {pending > 0 ? `${pending} pending task${pending === 1 ? "" : "s"}` : "No pending tasks"}
            {record.overdueTasks > 0 && ` · ${record.overdueTasks} overdue`}
          </p>}
        </div>
      </div>
      <ClearanceChecklist record={record} company={company} manage={false} canAct={writable && record.status === "Open"}
        employeeId={record.employeeId} self changed={changed} />
      <ExitInterviewPanel record={record} company={company} self
        canEdit={writable && record.status === "Open"} changed={changed} />
    </article>
  })}</div>
}
