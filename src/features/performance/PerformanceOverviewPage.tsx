import { FormField } from "@/components/ui/form-field"
import { BarList } from "@/components/ui/bar-list"
import { StatCard, StatGrid } from "@/components/ui/stat-card"
import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds } from "@/services/company-context"
import { historyApi as api } from "./history-api"

export default function PerformanceOverviewPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  return <div className="space-y-6">
    <PageHeader title="Performance Overview" />
    {company ? <Overview key={company + ":" + generation} company={company} />
      : <Alert>Select one company to view its performance overview.</Alert>}
  </div>
}

function Overview({ company }: { company: string }) {
  const [period, setPeriod] = useState("")
  const [department, setDepartment] = useState("")
  const periodsRead = usePermission("performance.periods.read")
  const evaluationsRead = usePermission("performance.evaluations.read")
  const plansRead = usePermission("performance.plans.read")
  const query = useQuery({ queryKey: ["performance", company, "overview", period, department],
    queryFn: ({ signal }) => api.overview(company, period, department, signal), placeholderData: previous => previous })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading performance overview…</LoadingState>
  const data = query.data
  const evaluationLink = (status?: number) => {
    if (!evaluationsRead) return undefined
    const params = new URLSearchParams()
    if (period) params.set("period", period)
    if (department) params.set("department", department)
    if (status) params.set("status", String(status))
    return "/performance/evaluations?" + params
  }
  return <div className="space-y-5">
    <div className="flex flex-wrap gap-3">
      <FormField className="min-w-48" label="Evaluation period">
        <Select value={period} onChange={e => setPeriod(e.target.value)}>
        <option value="">All periods</option>
        {data.periods.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
      </Select>
      </FormField>
      <FormField className="min-w-48" label="Department">
        <Select value={department} onChange={e => setDepartment(e.target.value)}>
        <option value="">All departments</option>
        {data.departments.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}
      </Select>
      </FormField>
    </div>
    <StatGrid>
      <StatCard label="Active periods" value={data.activePeriods} href={periodsRead ? "/performance/periods" : undefined} />
      <StatCard label="Assigned evaluations" value={data.assigned} href={evaluationLink()} />
      <StatCard label="Pending self-assessments" value={data.pendingSelfAssessment} href={evaluationLink(1)} />
      <StatCard label="Pending supervisor reviews" value={data.pendingSupervisor} href={evaluationLink(3)} />
      <StatCard label="Pending final reviews" value={data.pendingFinalReview} href={evaluationLink(4)} />
      <StatCard label="Pending approvals" value={data.pendingApproval} href={evaluationLink(5)} />
      <StatCard label="Completed evaluations" value={data.completed} href={evaluationLink(9)} />
      <StatCard label="Completion rate" value={data.completionPercent + "%"} href={evaluationLink()} />
      <StatCard label="Active improvement plans" value={data.activePlans} href={plansRead ? "/performance/plans?status=active" : undefined} />
      <StatCard label="Overdue improvement plans" value={data.overduePlans} href={plansRead ? "/performance/plans?status=overdue" : undefined} />
    </StatGrid>
    <section className="space-y-3" aria-label="Finalized rating distributions">
      <h2 className="text-lg font-medium">Released rating distributions</h2>
      {!data.ratings.length && <p className="text-sm text-muted-foreground">Rating summaries appear when a period, department, and scale has results for at least five employees.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {data.ratings.map((cohort, i) => <article key={cohort.periodId + cohort.departmentId + i} className="space-y-3 rounded-lg border bg-card p-4">
          <h3 className="text-base font-medium">{cohort.periodName} · {cohort.departmentName}</h3>
          <p>{cohort.scaleName} ({cohort.minimum}–{cohort.maximum}) · {cohort.count} results</p>
          <p className="text-xl font-semibold">{cohort.average.toFixed(2)} average</p>
          {cohort.distribution.length ? <BarList label={cohort.periodName + " rating distribution"} max={cohort.count}
            items={cohort.distribution.map(bucket => ({ label: bucket.classification, value: bucket.count }))} /> : <p className="text-sm text-muted-foreground">Distribution withheld for small classification groups.</p>}
        </article>)}
      </div>
    </section>
  </div>
}
