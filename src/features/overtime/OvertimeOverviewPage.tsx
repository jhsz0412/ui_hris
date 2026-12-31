import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds } from "@/services/company-context"
import { workClasses } from "./overtime-api"
import { reportingApi } from "./overtime-reporting-api"

const measures = [
  { key: "requestedMinutes", label: "Requested", color: "bg-muted-foreground" },
  { key: "approvedMinutes", label: "Approved", color: "bg-primary/60" },
  { key: "verifiedMinutes", label: "Verified", color: "bg-primary" },
] as const
const groups = { departments: "Department", employments: "Employment", periods: "Month", classifications: "Work classification" }
const number = new Intl.NumberFormat()

export default function OvertimeOverviewPage() {
  const companies = useCompanyIds()
  const company = companies.length === 1 ? companies[0] : undefined
  const generation = useCompanyGeneration()
  return <div className="space-y-6">
    <PageHeader title="Overtime Overview" description="Review overtime volume, approvals, verification, and compensation by work period." />
    {company ? <Overview key={`${company}:${generation}`} company={company} /> : <Alert>Select one company to view overtime totals.</Alert>}
  </div>
}

function Overview({ company }: { company: string }) {
  const [filters, setFilters] = useState({ from: "", to: "", employee: "", department: "", classification: "" })
  const [group, setGroup] = useState<keyof typeof groups>("departments")
  const canReadRequests = usePermission("overtime.requests.read")
  const canReadVerification = usePermission("overtime.verification.read")
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ""))
  const report = useQuery({ queryKey: ["overtime", company, "overview", query.toString()], placeholderData: keepPreviousData,
    queryFn: ({ signal }) => reportingApi.overview(company, query, signal) })
  const data = report.data
  const update = (key: keyof typeof filters, value: string) => setFilters(previous => ({ ...previous, [key]: value }))
  const drilldown = (page: string, values: Record<string, string> = {}) => `/overtime/${page}?` + new URLSearchParams({
    from: data?.from ?? "", to: data?.to ?? "", ...(filters.employee ? { employee: filters.employee } : {}), ...values,
  })
  const max = Math.max(1, ...(data?.classifications.flatMap(row => measures.map(measure => row[measure.key])) ?? []))

  return <>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label className="text-sm">From<Input type="date" value={filters.from} onChange={e => update("from", e.target.value)} /></label>
      <label className="text-sm">To<Input type="date" value={filters.to} onChange={e => update("to", e.target.value)} /></label>
      <label className="text-sm">Department<Select value={filters.department} onChange={e => update("department", e.target.value)}>
        <option value="">All departments</option>{data?.departmentOptions.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
      </Select></label>
      <label className="text-sm">Employment<Select value={filters.employee} onChange={e => update("employee", e.target.value)}>
        <option value="">All employments</option>{data?.employeeOptions.map(x => <option key={x.id} value={x.id}>{x.name} · {x.number}</option>)}
      </Select></label>
      <label className="text-sm">Work classification<Select value={filters.classification} onChange={e => update("classification", e.target.value)}>
        <option value="">All classifications</option>{workClasses.map((label, value) => <option key={label} value={value}>{label}</option>)}
      </Select></label>
    </div>
    {report.error && <Alert variant="destructive">{report.error.message}</Alert>}
    {report.isPending && <LoadingState className="p-0">Loading overtime overview…</LoadingState>}
    {data && <>
      <p className="text-sm text-muted-foreground">{data.from} through {data.to} · Minutes</p>
      <dl className="grid gap-3 sm:grid-cols-3">
        {measures.map(x => <div key={x.key} className="rounded-lg border bg-card p-3"><dt>{x.label}</dt>
          <dd className="text-2xl font-semibold">{number.format(data.total[x.key])}</dd></div>)}
      </dl>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Submitted", data.counts.pendingSubmission, canReadRequests ? drilldown("requests", { state: "1" }) : ""],
          ["Under approval", data.counts.underApproval, canReadRequests ? drilldown("requests", { state: "2" }) : ""],
          ["Awaiting verification", data.counts.awaitingVerification, canReadVerification ? drilldown("verification", { view: "pending" }) : ""],
          ["Verification review", data.counts.needsVerificationReview, canReadVerification ? drilldown("verification", { view: "review" }) : ""],
          ["Pending Payroll handoff", data.counts.pendingPayroll, canReadVerification ? drilldown("verification", { view: "payroll" }) : ""],
          ["Active CTO credits", data.counts.ctoCredits, ""],
          ["CTO reconciliation", data.counts.ctoReconciliation, canReadVerification ? drilldown("verification", { view: "reconciliation" }) : ""],
          ["Policy exceptions", data.counts.policyExceptions, canReadRequests ? drilldown("requests") : ""],
        ].map(([label, count, link]) => <div key={label} className="rounded-lg border bg-card p-3 text-sm">
          <dt>{link ? <Link className="text-primary underline" to={String(link)}>{label}</Link> : label}</dt>
          <dd className="mt-1 font-semibold">{count}</dd>
        </div>)}
      </dl>
      <section className="space-y-4 rounded-lg border bg-card p-4" aria-label="Overtime minutes by work classification">
        <h2 className="font-semibold">Minutes by work classification</h2>
        {data.classifications.length ? data.classifications.map(row => <div key={row.key} className="space-y-1">
          <h3 className="text-sm font-medium">{row.label}</h3>
          {measures.map(measure => <div key={measure.key} className="grid grid-cols-[5rem_1fr_3.5rem] items-center gap-2 text-xs">
            <span>{measure.label}</span><div className="h-2 rounded bg-muted" aria-hidden="true">
              <div className={`h-full rounded ${measure.color}`} style={{ width: `${row[measure.key] * 100 / max}%` }} />
            </div><span className="text-right tabular-nums">{number.format(row[measure.key])}</span>
          </div>)}
        </div>) : <p className="text-sm text-muted-foreground">No overtime minutes in this period.</p>}
      </section>
      <DirectorySurface title="Overtime breakdown" toolbar={<label className="text-sm">Group by<Select value={group}
        onChange={e => setGroup(e.target.value as typeof group)}>
        {Object.entries(groups).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select></label>}>
        {data[group].length ? <DirectoryRows label="Overtime totals" rows={data[group].map(row => ({ ...row, id: row.key }))} columns={[
          { key: "name", label: "Group", primary: true, cell: row => canReadRequests && group === "employments"
            ? <Link className="text-primary underline" to={drilldown("requests", { employee: row.key })}>{row.label}</Link> : row.label },
          ...measures.map(measure => ({ key: measure.key, label: measure.label,
            cell: (row: (typeof data)[typeof group][number]) => number.format(row[measure.key]) })),
        ]} /> : <div className="p-4"><EmptyState title="No matching records." /></div>}
      </DirectorySurface>
    </>}
  </>
}
