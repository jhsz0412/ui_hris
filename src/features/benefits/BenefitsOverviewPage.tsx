import { LoadingState } from "@/components/ui/loading-state"
import { Table } from "@/components/ui/table"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { PerformancePrint as PrintableReport } from "@/features/performance/PerformancePrint"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { benefitsApi as api } from "./benefits-api"

const amount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const handoffKinds = ["", "Recurring allowance", "Premium arrangement", "Employee deduction", "Reimbursement"]

export default function BenefitsOverviewPage() {
  const ids = useCompanyIds()
  const generation = useCompanyGeneration()
  return <div className="space-y-6">
    <PageHeader title="Benefits Overview" description="Review company coverage, claims, and benefit commitments." />
    {ids.length === 1 ? <Workspace key={ids[0] + ":" + generation} company={ids[0]} />
      : <Alert>Select one company to view the benefits overview.</Alert>}
  </div>
}

function Workspace({ company }: { company: string }) {
  const [filters, setFilters] = useState<Record<string, string>>({})
  const plans = usePermission("benefits.plans.read")
  const employees = usePermission("benefits.employees.read")
  const requests = usePermission("benefits.requests.read")
  const handoffs = usePermission("benefits.handoffs.read")
  const overview = useQuery({
    queryKey: ["benefits", company, "overview", filters],
    queryFn: ({ signal }) => api.overview(company, filters, signal),
  })
  const data = overview.data
  const metrics = [
    { title: "Active plans", value: data?.activePlans, to: plans ? "/benefits/plans" : undefined },
    { title: "Active enrollments", value: data?.activeEnrollments, to: employees ? "/benefits/employees?coverage=active" : undefined },
    { title: "Eligible awaiting enrollment", value: data?.eligibleAwaitingEnrollment, to: employees ? "/benefits/employees?coverage=review" : undefined },
    { title: "Pending requests", value: data?.pendingRequests, to: requests ? "/benefits/requests?status=pending" : undefined },
    { title: "Approved and unsettled", value: data?.approvedUnsettled, to: requests ? "/benefits/requests?status=unsettled" : undefined },
    { title: "Expiring in 30 days", value: data?.expiringCoverage, to: employees ? "/benefits/employees?coverage=review" : undefined },
  ]
  const utilization = <Table label="Benefit utilization">
    <thead><tr>{["Month", "Category", "Department", "Unit", "Net utilized"].map(label =>
      <th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{data?.utilization.map(row => <tr key={[row.month, row.category, row.department, row.unit].join("|")}>
      <td>{row.month}</td><td>{row.category}</td><td>{row.department}</td>
      <td>{row.unit}</td><td>{amount.format(row.amount)}</td>
    </tr>)}</tbody>
  </Table>
  return <>
    <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
      event.preventDefault()
      const values = new FormData(event.currentTarget)
      setFilters(Object.fromEntries([...values].filter(([, value]) => value).map(([key, value]) => [key, String(value)])))
    }}>
      <label className="grid gap-1">From<Input name="from" type="date" defaultValue="" /></label>
      <label className="grid gap-1">To<Input name="to" type="date" defaultValue="" /></label>
      <label className="grid gap-1">Department<Select name="department">
        <option value="">All departments</option>{data?.departments.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
      </Select></label>
      <Button type="submit" variant="outline">Apply filters</Button>
    </form>
    {overview.error && <Alert variant="destructive">{overview.error.message}</Alert>}
    {overview.isPending && <LoadingState className="p-0">Loading company benefits…</LoadingState>}
    {data && <>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(metric => <div className="rounded-xl border border-border bg-card p-4" key={metric.title}>
          <dt className="text-sm text-muted-foreground">{metric.to
            ? <Link className="underline" to={metric.to}>{metric.title}</Link> : metric.title}</dt>
          <dd className="text-2xl font-semibold">{metric.value}</dd>
        </div>)}
      </dl>
      <DirectorySurface title="Configured premium commitments" summary={"Active coverage as of " + data.asOf}>
        {data.configuredPremiums.length ? <DirectoryRows label="Configured premium commitments"
          rows={data.configuredPremiums.map(row => ({ ...row, id: row.currency }))} columns={[
            { key: "currency", label: "Currency", primary: true, cell: row => row.currency },
            { key: "employer", label: "Employer commitment", cell: row => amount.format(row.employerCommitment) },
            { key: "employee", label: "Employee commitment", cell: row => amount.format(row.employeeCommitment) },
          ]} /> : <div className="p-4"><EmptyState title="No active premium commitments." /></div>}
      </DirectorySurface>
      {!!data.confirmedSettlements.length && <DirectorySurface title="Confirmed claim settlements"
        summary={"By benefit occurrence from " + data.from + " to " + data.to}>
        <DirectoryRows label="Confirmed claim settlements"
          rows={data.confirmedSettlements.map(row => ({ ...row, id: row.currency }))} columns={[
            { key: "currency", label: "Currency", primary: true, cell: row => row.currency },
            { key: "amount", label: "Confirmed amount", cell: row => amount.format(row.confirmedAmount) },
          ]} />
      </DirectorySurface>}
      <DirectorySurface title="Benefit utilization" summary={data.from + " to " + data.to}
        toolbar={data.utilization.length ? <PrintableReport title="Benefit utilization" label="Print utilization">
          <p>{data.from} to {data.to}</p>{utilization}
        </PrintableReport> : undefined}>
        {data.utilization.length ? utilization
          : <div className="p-4"><EmptyState title="No posted utilization for this period." /></div>}
      </DirectorySurface>
    </>}
    {handoffs && <Handoffs company={company} />}
  </>
}

function Handoffs({ company }: { company: string }) {
  const client = useQueryClient()
  const writable = useWriteCompanyId() === company
  const manage = usePermission("benefits.handoffs.manage") && writable
  const readEnrollments = usePermission("benefits.enrollments.read")
  const readEntitlements = usePermission("benefits.entitlements.read")
  const readRequests = usePermission("benefits.requests.read")
  const [kind, setKind] = useState(1)
  const [source, setSource] = useState("")
  const key = ["benefits", company, "handoffs"]
  const handoffs = useQuery({ queryKey: key, queryFn: ({ signal }) => api.handoffs(company, signal) })
  const enrollments = useQuery({ queryKey: ["benefits", company, "enrollments"],
    queryFn: ({ signal }) => api.enrollments(company, signal), enabled: manage && readEnrollments && (kind === 2 || kind === 3) })
  const entitlements = useQuery({ queryKey: ["benefits", company, "entitlements"],
    queryFn: ({ signal }) => api.entitlements(company, signal), enabled: manage && readEntitlements && kind === 1 })
  const requests = useQuery({ queryKey: ["benefits", company, "requests"],
    queryFn: ({ signal }) => api.requests(company, signal), enabled: manage && readRequests && kind === 4 })
  const prepare = useMutation({
    mutationFn: () => api.prepareHandoff(company, kind, source),
    onSuccess: async () => { setSource(""); await client.invalidateQueries({ queryKey: key }) },
  })
  const download = useMutation({
    mutationFn: () => api.exportHandoffs(company),
    onSuccess: blob => {
      const href = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = href
      anchor.download = "benefit-handoffs.csv"
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(href), 1000)
    },
  })
  let choices: { id: string; title: string }[]
  if (kind === 1)
    choices = (entitlements.data ?? []).filter(row => row.isActive && row.unit === 1 && row.periodType !== 5 &&
      row.administrationMethod === 5)
      .flatMap(row => row.periods.filter(period => period.grantedAmount > 0)
        .map(period => ({ id: period.id, title: row.employeeName + " · " + row.name + " · " + period.periodStartDate })))
  else if (kind === 4)
    choices = (requests.data ?? []).filter(row => row.status === 5 && row.settlementStatus === 1 && row.approvedAmount !== null)
      .map(row => ({ id: row.id, title: row.planName + " · " + row.occurrenceDate + " · " + row.approvedAmount }))
  else
    choices = (enrollments.data ?? []).filter(row => row.status === 2 && row.administrationMethod !== 3)
      .map(row => ({ id: row.id, title: row.employeeName + " · " + row.planName }))
  const error = handoffs.error ?? prepare.error ?? download.error ?? enrollments.error ?? entitlements.error ?? requests.error
  return <DirectorySurface title="Payroll and Finance handoff"
    toolbar={<Button variant="outline" disabled={download.isPending || !handoffs.data?.some(row =>
      row.reconciliationStatus === "Pending")} onClick={() => download.mutate()}>Export pending CSV</Button>}>
    {error && <Alert variant="destructive">{error.message}</Alert>}
    {manage && <form className="flex flex-wrap items-end gap-3 p-4" onSubmit={event => { event.preventDefault(); prepare.mutate() }}>
      <label className="grid gap-1">Handoff type<Select value={kind} onChange={e => { setKind(Number(e.target.value)); setSource("") }}>
        {handoffKinds.slice(1).map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
      </Select></label>
      <label className="grid gap-1">Source record<Select required value={source} onChange={e => setSource(e.target.value)}>
        <option value="">Select an eligible source</option>
        {choices.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}
      </Select></label>
      <Button type="submit" disabled={!source || prepare.isPending}>Prepare handoff</Button>
    </form>}
    {prepare.isSuccess && <p className="px-4 pb-3" role="status">Handoff prepared.</p>}
    {handoffs.isPending && <LoadingState rows={3}>Loading handoffs…</LoadingState>}
    {handoffs.data?.length === 0 && <div className="p-4"><EmptyState title="No handoffs prepared." /></div>}
    {!!handoffs.data?.length && <DirectoryRows label="Benefit handoffs" rows={handoffs.data} columns={[
      { key: "kind", label: "Type", primary: true, cell: row => handoffKinds[row.kind] },
      { key: "version", label: "Version", cell: row => row.version },
      { key: "date", label: "Effective from", cell: row => row.terms.effectiveFrom },
      { key: "amount", label: "Configured amounts", cell: row => row.terms.amount === null
        ? row.terms.currency + " " + amount.format(row.terms.employeePremium) + " employee / " +
          amount.format(row.terms.employerPremium) + " employer"
        : row.terms.currency + " " + amount.format(row.terms.amount) },
      { key: "status", label: "Reconciliation", cell: row => row.reconciliationStatus },
      { key: "reference", label: "Settlement reference", cell: row => row.settlementReference ?? "—" },
    ]} />}
  </DirectorySurface>
}
