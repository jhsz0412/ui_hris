import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Pager } from "@/components/ui/pager"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarRange } from "lucide-react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { LeaveApplicationHistory, LeaveApprovalLevels } from "./LeaveApplicationHistory"
import { LeaveCoveredTimes } from "./LeaveCoveredTimes"
import { LeaveOverview } from "./LeaveOverview"
import { dayPortionLabel, leaveAdministrationApi, saveLeaveAttachment } from "./leave-application-api"
import { useLeaveCompany } from "./use-leave-company"

const pageSize = 100
const filtersInitial = { employeeId: "", leaveTypeId: "", status: "", from: "", to: "" }
const statuses = { Draft: "Draft", SubmissionPending: "Routing pending", Pending: "Pending", Approved: "Approved", Rejected: "Rejected", Cancelled: "Cancelled" }
const label = (value: string) => statuses[value as keyof typeof statuses] ?? value
const rootKey = (company: string) => ["leave-administration", company]

function AdminDetails({ company, id, write, close }: { company: string; id: string; write: boolean; close: () => void }) {
  const client = useQueryClient()
  const reasonId = useId()
  const [reason, setReason] = useState("")
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const detail = useQuery({ queryKey: [...rootKey(company), "detail", id], retry: false,
    queryFn: ({ signal }) => leaveAdministrationApi.details(company, id, signal) })

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError("")
    try { await work() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to complete the action.") }
    finally { setBusy(false) }
  }

  function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const current = detail.data
    if (!current || !write || !current.canCancel || !reason.trim()) return
    void run(async () => {
      await leaveAdministrationApi.cancel(company, id, current.rowVersion, reason.trim())
      setReason("")
      setConfirm(false)
      setNotice("Approved leave cancelled.")
      await Promise.all([
        client.invalidateQueries({ queryKey: rootKey(company) }),
        client.invalidateQueries({ queryKey: ["leave-applications", company] }),
        client.invalidateQueries({ queryKey: ["leave-balances", company] }),
      ])
    })
  }

  return <Dialog title="Leave application" size="lg" onClose={() => { if (!busy) close() }}>
    {detail.isPending ? <LoadingState className="p-0">Loading leave application…</LoadingState> : detail.error ? <ErrorState className="p-4" message={detail.error.message} onRetry={() => void detail.refetch()} />
      : <div className="space-y-4">
        <div><strong>{detail.data.item.employeeName} · {detail.data.item.application.leaveTypeName}</strong>
          <p>{detail.data.item.application.startDate} to {detail.data.item.application.endDate} · {detail.data.item.application.totalDays} days · {label(detail.data.item.application.status)}</p>
        </div>
        {notice && <Alert>{notice}</Alert>}
        {detail.data.approval && <LeaveApprovalLevels progress={detail.data.approval} />}
        <section aria-label="Daily calculation"><h3 className="text-base font-medium">Daily calculation</h3>
          <ul className="text-sm">{detail.data.days.map(day => <li key={day.date}>{day.date} · {dayPortionLabel[day.portion]} · {day.days}
            <LeaveCoveredTimes day={day} />
          </li>)}</ul>
        </section>
        {detail.data.privateDetails && <>
          <div><h3 className="text-base font-medium">Reason</h3><p className="whitespace-pre-wrap break-words">{detail.data.privateDetails.reason}</p></div>
          <section aria-label="Attachments" className="space-y-2"><h3 className="text-base font-medium">Attachments</h3>
            {detail.data.privateDetails.attachments.length ? <ul className="space-y-2">{detail.data.privateDetails.attachments.map(file => <li key={file.id}>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => { void run(async () => {
                saveLeaveAttachment(await leaveAdministrationApi.download(company, id, file), file.fileName)
              }) }}>{file.fileName}</Button>
            </li>)}</ul> : <p className="text-sm text-muted-foreground">No attachments.</p>}
          </section>
        </>}
        <LeaveApplicationHistory history={detail.data.history} />
        {error && <Alert variant="destructive">{error}</Alert>}
        {write && detail.data.canCancel && (confirm ? <form onSubmit={cancel} className="space-y-3">
          <Alert>This cancels the full application and returns any consumed leave days to the balance.</Alert>
          <FormField label="Cancellation reason" htmlFor={reasonId} required>
            <Input id={reasonId} value={reason} maxLength={500} onChange={event => setReason(event.target.value)} required disabled={busy} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirm(false)}>Keep leave</Button>
            <Button type="submit" variant="destructive" disabled={busy || !reason.trim()}>Confirm cancellation</Button>
          </div>
        </form> : <Button variant="outline" onClick={() => setConfirm(true)}>Cancel approved leave</Button>)}
      </div>}
  </Dialog>
}

function Administration({ company, write }: { company: string; write: boolean }) {
  const [filters, setFilters] = useState(filtersInitial)
  const [offset, setOffset] = useState(0)
  const [opened, setOpened] = useState<string>()
  const options = useQuery({ queryKey: [...rootKey(company), "options"], retry: false,
    queryFn: ({ signal }) => leaveAdministrationApi.options(company, signal) })
  const list = useQuery({ queryKey: [...rootKey(company), "list", filters, offset], retry: false,
    enabled: !filters.from || !filters.to || filters.from <= filters.to,
    queryFn: ({ signal }) => leaveAdministrationApi.list(company, filters, offset, signal) })

  function update(name: keyof typeof filters, value: string) {
    setOffset(0)
    setFilters(current => ({ ...current, [name]: value }))
  }

  return <>
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    {options.data && <LeaveOverview company={company} options={options.data} />}
    <DirectorySurface title="Company leave applications" toolbar={<div className="flex flex-wrap gap-2">
      <SearchableSelect aria-label="Employee" className="w-auto" value={filters.employeeId}
        onValueChange={nextValue => update("employeeId", nextValue)} placeholder="All employees"
        options={options.data?.employees.map(employee => ({ value: employee.id, label: `${employee.name} · ${employee.employeeNumber}` }))} />
      <SearchableSelect aria-label="Leave type" className="w-auto" value={filters.leaveTypeId}
        onValueChange={nextValue => update("leaveTypeId", nextValue)} placeholder="All leave types"
        options={options.data?.leaveTypes.map(type => ({ value: type.id, label: type.name }))} />
      <Select aria-label="Status" className="w-auto" value={filters.status} onChange={event => update("status", event.target.value)}>
        <option value="">All statuses</option>
        {Object.entries(statuses).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Select>
      <label className="flex items-center gap-1 text-sm">From <Input type="date" value={filters.from} onChange={event => update("from", event.target.value)} /></label>
      <label className="flex items-center gap-1 text-sm">To <Input type="date" value={filters.to} onChange={event => update("to", event.target.value)} /></label>
    </div>} footer={(offset > 0 || list.data?.length === pageSize) && <Pager canPrevious={!!offset} canNext={list.data?.length === pageSize}
      onPrevious={() => setOffset(offset - pageSize)} onNext={() => setOffset(offset + pageSize)} />}>
      {filters.from && filters.to && filters.from > filters.to ? <Alert variant="destructive">The end date must be on or after the start date.</Alert>
        : list.isPending ? <LoadingState rows={3}>Loading leave applications…</LoadingState>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : !list.data.length ? <EmptyState icon={<CalendarRange />} title="No matching applications" />
        : <DirectoryRows label="Company leave applications" rows={list.data.map(row => ({ ...row, id: row.application.id }))} columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => row.employeeName },
          { key: "type", label: "Leave type", cell: row => row.application.leaveTypeName },
          { key: "dates", label: "Dates", cell: row => `${row.application.startDate} to ${row.application.endDate}` },
          { key: "status", label: "Status", cell: row => label(row.application.status) },
          { key: "actions", label: "Actions", actions: true, cell: row => <Button variant="outline" size="sm" onClick={() => setOpened(row.id)}>Details</Button> },
        ]} />}
    </DirectorySurface>
    {opened && <AdminDetails company={company} id={opened} write={write} close={() => setOpened(undefined)} />}
  </>
}

export default function LeaveAdministrationPage() {
  const { company, writeCompany, generation } = useLeaveCompany()
  return <div className="space-y-6">
    <PageHeader title="Leave Administration" description="Review company applications, approval progress, and cancellation history." />
    {company ? <Administration key={`${company}/${generation}`} company={company} write={writeCompany === company} />
      : <Alert>Select a company to review its leave applications.</Alert>}
  </div>
}
