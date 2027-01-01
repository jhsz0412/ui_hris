import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Fingerprint } from "lucide-react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorState } from "@/components/ui/error-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { LoadingState } from "@/components/ui/loading-state"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { Select } from "@/components/ui/select"
import { useCompanies } from "@/features/organization/companies/company-api"
import { companyContext, useCompanyGeneration, useCompanyIds } from "@/services/company-context"
import { rawAttendanceApi, type RawAttendanceLog, type RawAttendanceQuery } from "./raw-attendance-api"

const initialQuery = { page: 1, pageSize: 50 }
const pageSizes = [20, 50, 100]
const selectors = [
  { key: "punchKind", label: "Punch state", all: "All states", options: [["TimeIn", "Time In"], ["TimeOut", "Time Out"]] },
  { key: "mapping", label: "Employee mapping", all: "All mappings", options: [["Matched", "Matched"], ["Unmatched", "Unmatched"]] },
  { key: "dataSource", label: "Data source", all: "All sources", options: [["Sample", "Sample"], ["Real", "Real"]] },
  { key: "sort", label: "Sort", all: "Newest first", options: [["Oldest", "Oldest first"], ["BiometricsId", "Biometrics ID"]] },
] as const

function punchLabel(value: string) {
  const state = value.trim().toUpperCase()
  if (["0", "IN", "CHECK IN", "CHECK-IN", "TIME IN"].includes(state)) return "Time In"
  if (["1", "OUT", "CHECK OUT", "CHECK-OUT", "TIME OUT"].includes(state)) return "Time Out"
  return value
}

function rowId(row: RawAttendanceLog) {
  return JSON.stringify([row.companyId, row.sourceSystem, row.sourceInstance, row.sourceTransactionId])
}

function BiometricsForCompany({ company }: { company: string }) {
  const [query, setQuery] = useState<RawAttendanceQuery>(initialQuery)
  const options = useQuery({
    queryKey: ["timekeeping", company, "raw-attendance", "options"],
    retry: false,
    queryFn: ({ signal }) => rawAttendanceApi.options(company, signal),
  })
  const invalidDates = Boolean(query.fromDate && query.toDate && query.fromDate > query.toDate)
  const list = useQuery({
    queryKey: ["timekeeping", company, "raw-attendance", query],
    retry: false,
    enabled: !invalidDates,
    queryFn: ({ signal }) => rawAttendanceApi.list(company, query, signal),
  })
  const rows = (list.data?.items ?? []).map(row => ({ ...row, id: rowId(row) }))
  const total = list.data?.total ?? 0
  const hasFilters = Object.entries(query).some(([key, value]) => typeof value === "string" && key !== "sort" && value)
  const summary = list.data?.summary
  const update = (changes: Partial<RawAttendanceQuery>) => setQuery(current => ({ ...current, page: 1, ...changes }))

  return <div className="space-y-4">
    {rows.some(row => row.isSimulated) && <Alert variant="info" role="status">
      Sample rows contain simulated biometric punches.
    </Alert>}
    {options.error && <ErrorState message={options.error.message} onRetry={() => void options.refetch()} />}
    {summary && <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Filtered biometric log totals">
      {[["Total logs", total], ["Time In", summary.timeIn], ["Time Out", summary.timeOut], ["Unmatched records", summary.unmatched]]
        .map(([label, count]) => <div key={label} className="rounded-lg border border-border bg-card p-3">
          <dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold">{count}</dd>
        </div>)}
    </dl>}
    <DirectorySurface title="Raw biometric punches"
      toolbar={<>
        <FormField label="Employee">
          <SearchableSelect aria-label="Filter by employee" className="w-full sm:w-56" value={query.employeeId ?? ""}
            onValueChange={employeeId => update({ employeeId })} placeholder="All employees"
            options={(options.data?.employees ?? []).filter(employee => !query.departmentId || employee.departmentId === query.departmentId)
              .map(employee => ({ value: employee.id, label: [employee.name, employee.employeeNumber, employee.biometricsId].filter(Boolean).join(" · ") }))} />
        </FormField>
        <FormField label="Department">
          <SearchableSelect aria-label="Filter by department" value={query.departmentId ?? ""} placeholder="All departments"
            onValueChange={departmentId => update({ departmentId, employeeId: "" })}
            options={(options.data?.departments ?? []).map(item => ({ value: item.id, label: item.name }))} />
        </FormField>
        <FormField label="From">
          <Input aria-label="From date" type="date" value={query.fromDate ?? ""}
            onChange={event => update({ fromDate: event.target.value })}/>
        </FormField>
        <FormField label="To">
          <Input aria-label="To date" type="date" value={query.toDate ?? ""}
            onChange={event => update({ toDate: event.target.value })}/>
        </FormField>
        <FormField label="Device">
          <SearchableSelect aria-label="Filter by device" value={query.device ?? ""} placeholder="All devices"
            onValueChange={device => update({ device })}
            options={(options.data?.devices ?? []).map(item => ({ value: item.id, label: item.name === item.id ? item.name : item.name + " · " + item.id }))} />
        </FormField>
        {selectors.map(({ key, label, all, options }) => <FormField key={key} label={label}>
          <Select aria-label={label} value={query[key] ?? ""} onChange={event => update({ [key]: event.target.value })}>
            <option value="">{all}</option>
            {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </Select>
        </FormField>)}
        {hasFilters && <Button variant="ghost" onClick={() => setQuery({ ...initialQuery, pageSize: query.pageSize, sort: query.sort })}>
          Clear filters
        </Button>}
      </>}
      footer={<div className="flex flex-wrap items-center justify-between gap-3">
        <Select aria-label="Rows per page" className="w-32" value={String(query.pageSize)}
          onChange={event => update({ pageSize: Number(event.target.value) })}>
          {pageSizes.map(size => <option key={size} value={size}>{size} per page</option>)}
        </Select>
        {total > 0 && <Pagination page={query.page} pageSize={query.pageSize} total={total} onChange={page => update({ page })}/>}
      </div>}
    >
      {invalidDates ? <div className="p-4"><Alert variant="destructive">From date must be on or before To date.</Alert></div>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : list.isPending ? <LoadingState rows={3} className="p-4">Loading biometric punches…</LoadingState>
        : rows.length ? <div className="overflow-x-auto"><div className="xl:min-w-[116rem]">
          <DirectoryRows rows={rows} label="Biometric punches" columns={[
            { key: "employee", label: "Employee name", primary: true, width: "10rem", cell: row => row.employeeName ?? "—" },
            { key: "number", label: "Employee number", cell: row => row.employeeNumber ?? "—" },
            { key: "biometric", label: "Biometrics ID", cell: row => <span className="font-mono text-xs">{row.biometricId}</span> },
            { key: "company", label: "Company", cell: row => row.companyName || options.data?.companyName || "—" },
            { key: "department", label: "Department", cell: row => row.departmentName ?? "—" },
            { key: "date", label: "Punch date", width: "7rem", cell: row => <time dateTime={row.punchTime}>{row.punchTime.slice(0, 10)}</time> },
            { key: "time", label: "Punch time", width: "7rem", cell: row => <>
              <time dateTime={row.punchTime}>{row.punchTime.slice(11, 19)}</time>
              <p className="text-xs text-muted-foreground">{row.sourceTimeZoneId}</p>
            </> },
            { key: "state", label: "Punch state", width: "6rem", cell: row => <Badge variant="outline">{punchLabel(row.punchState)}</Badge> },
            { key: "verification", label: "Verification type", width: "6rem", cell: row => row.verifyType ?? "—" },
            { key: "device", label: "Device name", cell: row => row.terminalAlias ?? "—" },
            { key: "serial", label: "Device serial number", cell: row => row.terminalSn ?? "—" },
            { key: "source", label: "Data source", cell: row => <>
              <Badge variant={row.isSimulated ? "warning" : "outline"}>{row.isSimulated ? "Sample" : "Real"}</Badge>
              <p className="text-xs text-muted-foreground">{row.sourceSystem}</p>
            </> },
            { key: "mapping", label: "Employee mapping status", width: "7rem", cell: row =>
              <Badge variant={row.employeeId ? "success" : "outline"}>{row.employeeId ? "Matched" : "Unmatched"}</Badge> },
          ]}/>
        </div></div> : <div className="p-4"><EmptyState icon={<Fingerprint size={20} aria-hidden="true"/>}
          title={hasFilters ? "No punches match these filters." : "No biometric punches yet."}/></div>}
    </DirectorySurface>
  </div>
}

export default function RawAttendanceLogsPage() {
  const companyIds = useCompanyIds()
  const generation = useCompanyGeneration()
  const company = companyIds.length === 1 ? companyIds[0] : null
  const companies = useCompanies()
  return <div className="space-y-4">
    <PageHeader title="Biometrics Data" description="Review individual biometric punches in their original source time zone." />
    <div className="max-w-xs">
      <FormField label="Company">
        <Select aria-label="Biometrics company" value={company ?? ""} disabled={!companies.data?.length}
          onChange={event => companyContext.select(event.target.value || null)}>
          <option value="">Select one company</option>
          {(companies.data ?? []).map(option => <option key={option.id} value={option.id}>{option.displayName}</option>)}
        </Select>
      </FormField>
    </div>
    {company ? <BiometricsForCompany key={company + ":" + generation} company={company}/>
      : <Alert>Select one company to view biometric punches.</Alert>}
  </div>
}
