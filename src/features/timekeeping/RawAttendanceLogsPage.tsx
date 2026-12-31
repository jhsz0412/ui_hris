import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Fingerprint } from "lucide-react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { Select } from "@/components/ui/select"
import { useSchedulingCompany } from "@/features/scheduling/use-scheduling-company"
import {
  rawAttendanceApi,
  type RawAttendanceLog,
  type RawAttendanceQuery,
} from "./raw-attendance-api"

const PAGE_SIZE_OPTIONS = [20, 50, 100]

const PUNCH_STATES: Record<string, string> = {
  "0": "Check In",
  "1": "Check Out",
  "2": "Break Out",
  "3": "Break In",
  "4": "Overtime In",
  "5": "Overtime Out",
}

function formatPunchState(value: string): string {
  const label = PUNCH_STATES[value.trim()]
  return label ? `${label} (${value})` : value
}

function formatPunchTimestamp(value: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)/.exec(value)
  return match ? `${match[1]} ${match[2]}` : value
}

function rawRowId(row: RawAttendanceLog): string {
  return `${row.companyId}:${row.sourceSystem}:${row.sourceInstance}:${row.sourceTransactionId}`
}

function displayEmployee(row: RawAttendanceLog): string {
  if (row.employeeId && (row.employeeName || row.employeeNumber)) {
    return row.employeeName || row.employeeNumber || "Employee"
  }
  return "Unmatched punch"
}

function RawAttendanceForCompany({ company }: { company: string }) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [employeeId, setEmployeeId] = useState("")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")

  const query: RawAttendanceQuery = { page, pageSize, employeeId, fromDate, toDate }
  const options = useQuery({
    queryKey: ["timekeeping", company, "raw-attendance", "options"],
    retry: false,
    queryFn: ({ signal }) => rawAttendanceApi.options(company, signal),
  })
  const list = useQuery({
    queryKey: ["timekeeping", company, "raw-attendance", query],
    retry: false,
    queryFn: ({ signal }) => rawAttendanceApi.list(company, query, signal),
  })
  const rows = (list.data?.items ?? []).map(row => ({ ...row, id: rawRowId(row) }))
  const total = list.data?.total ?? 0
  const hasFilters = Boolean(employeeId || fromDate || toDate)
  const hasSimulated = rows.some(row => row.isSimulated)
  const timeZoneId = options.data?.timeZoneId ?? "Asia/Manila"

  return <div className="space-y-4">
    {hasSimulated && <Alert variant="info" role="status">
      Simulated rows are development demonstration data and are not captured from a live biometric device.
    </Alert>}

    <DirectorySurface
      title="Raw Attendance Logs"
      summary={`${total} ${total === 1 ? "transaction" : "transactions"} · Read-only raw punches`}
      toolbar={<>
        <SearchableSelect aria-label="Filter by employee" className="w-full sm:w-64" value={employeeId}
          onValueChange={nextValue => { setEmployeeId(nextValue); setPage(1) }} placeholder="All employees"
          options={(options.data?.employees ?? []).map(employee => ({ value: employee.id, label: `${employee.name} (${employee.employeeNumber}) ${employee.biometricsId ? ` · ${employee.biometricsId}` : ""}` }))} />
        <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          From
          <Input aria-label="From date" type="date" className="h-9 w-40" value={fromDate}
            onChange={event => { setFromDate(event.target.value); setPage(1) }}/>
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          To
          <Input aria-label="To date" type="date" className="h-9 w-40" value={toDate}
            onChange={event => { setToDate(event.target.value); setPage(1) }}/>
        </label>
        {hasFilters && <Button variant="ghost" className="h-9" onClick={() => {
          setEmployeeId(""); setFromDate(""); setToDate(""); setPage(1)
        }}>Clear filters</Button>}
      </>}
      footer={<div className="flex flex-wrap items-center justify-between gap-3">
        <Select aria-label="Rows per page" className="w-32" value={String(pageSize)}
          onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }}>
          {PAGE_SIZE_OPTIONS.map(size => <option key={size} value={size}>{size} per page</option>)}
        </Select>
        {total > 0 && <Pagination page={page} pageSize={pageSize} total={total} onChange={setPage}/>}
      </div>}
    >
      <p className="border-b border-border bg-muted/20 px-5 py-3 text-xs text-muted-foreground sm:px-6">
        Read-only raw transactions. Punch timestamps are shown in the source time zone ({timeZoneId}).
      </p>
      {list.isPending ? <LoadingState rows={3} className="p-5 sm:p-6">Loading raw attendance…</LoadingState>
        : list.isError && !list.data ? <div className="space-y-3 p-5 sm:p-6">
          <Alert variant="destructive">{list.error.message}</Alert>
          <Button type="button" variant="outline" onClick={() => list.refetch()}
            disabled={list.isFetching}>Retry</Button>
        </div>
        : <>
          {list.isError && !list.isFetching && (
            <div className="p-5 pb-0 sm:px-6"><Alert variant="destructive" role="alert">{list.error.message}</Alert></div>
          )}
          {rows.length ? <DirectoryRows rows={rows} label="Raw attendance logs" columns={[
            { key: "employee", label: "Employee", primary: true, cell: row => <div className="min-w-0">
              <p className="font-semibold text-foreground">{displayEmployee(row)}</p>
              <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                {row.employeeNumber ?? (row.employeeId ? "No employee number" : "No matching employee record")}
              </p>
            </div> },
            { key: "biometric", label: "Biometric ID", width: "8rem", cell: row => (
              <span className="font-mono text-xs">{row.biometricId}</span>
            ) },
            { key: "punchTime", label: "Punch timestamp", width: "13rem", cell: row => <>
              <p className="font-mono text-xs">{formatPunchTimestamp(row.punchTime)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{row.sourceTimeZoneId}</p>
            </> },
            { key: "punchState", label: "Punch state", width: "11rem", cell: row => (
              <Badge variant={row.punchState === "0" ? "success" : "outline"}>
                {formatPunchState(row.punchState)}
              </Badge>
            ) },
            { key: "device", label: "Device", width: "12rem", cell: row => <>
              <p>{row.terminalAlias || row.terminalSn || "—"}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {[row.terminalSn, row.areaAlias].filter(Boolean).join(" · ") || "No device details"}
              </p>
            </> },
            { key: "source", label: "Source", width: "10rem", cell: row => <div className="flex flex-wrap items-center gap-1.5">
              <span>{row.sourceSystem}</span>
              {row.isSimulated && <Badge variant="warning">Simulated</Badge>}
              <span className="sr-only">{row.sourceSystem} source {row.sourceInstance}</span>
            </div> },
          ]}/> : <div className="p-5 sm:p-6"><EmptyState icon={<Fingerprint size={20} aria-hidden="true"/>}
            title={hasFilters ? "No matching transactions." : "No raw attendance transactions yet."}
            description={hasFilters
              ? "Try adjusting the employee or date filters."
              : "Raw punches will appear here after a biometric source imports them."}/></div>}
        </>}
    </DirectorySurface>
  </div>
}

export default function RawAttendanceLogsPage() {
  const { company, generation } = useSchedulingCompany()
  return <div className="space-y-6">
    <PageHeader
      title="Raw Attendance Logs"
      description="Review immutable raw biometric punches as received from the attendance source."
    />
    {company
      ? <RawAttendanceForCompany key={`${company}:${generation}`} company={company}/>
      : <Alert>Select a single company to view its raw attendance logs.</Alert>}
  </div>
}
