import { FormField } from "@/components/ui/form-field"
import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { balanceApi, type Balance, type Period } from "./leave-balance-api"
import { LeaveCreditDialog } from "./LeaveCreditDialog"
import { BalanceTable } from "./MyLeaveBalancesPage"
import { useLeaveCompany } from "./use-leave-company"

type Options = Awaited<ReturnType<typeof balanceApi.options>>
type Editor = { kind: "period" | "delete"; period?: Period } | { kind: "grants" | "adjustments"; balance?: Balance }

function SaveDialog({ title, children, save, onClose }: {
  title: string; children: ReactNode; save: (data: FormData) => Promise<unknown>; onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setError("")
    setBusy(true)
    try { await save(data); onClose() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The change could not be saved.") }
    finally { setBusy(false) }
  }
  return <Dialog title={title} onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={submit} className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      <fieldset disabled={busy} className="space-y-3">{children}</fieldset>
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Confirm"}</Button>
      </DialogActions>
    </form>
  </Dialog>
}

function BalanceEditor({ company, editor, options, refresh, close }: {
  company: string; editor: Editor; options: Options; refresh: () => void; close: () => void
}) {
  const id = useId()
  const [type, setType] = useState("")
  const request = useRef<{ payload: string; key: string } | null>(null)
  const types = options.leaveTypes.filter(item => item.requiresBalance)
  const get = (data: FormData, key: string) => String(data.get(key) ?? "")
  if (editor.kind === "delete" && editor.period) {
    const period = editor.period
    return <SaveDialog title="Delete leave period" onClose={close} save={async () => {
      await balanceApi.deletePeriod(company, period); refresh()
    }}><p>Delete {period.name}?</p></SaveDialog>
  }
  if (editor.kind === "period") {
    const period = editor.period
    return <SaveDialog title={period ? "Edit leave period" : "New leave period"} onClose={close} save={async data => {
      await balanceApi.savePeriod(company, { leaveTypeId: period?.leaveTypeId ?? get(data, "type"),
        name: get(data, "name"), startDate: get(data, "start"), endDate: get(data, "end"), rowVersion: period?.rowVersion }, period?.id)
      refresh()
    }}>
      <FormField label="Leave type" htmlFor={id + "type"}>
        <SearchableSelect id={id + "type"} name="type" defaultValue={period?.leaveTypeId ?? ""} disabled={!!period} required
        placeholder="Select leave type"
        options={options.leaveTypes.map(item => ({ value: item.id, label: item.name }))} />
      </FormField>
      <FormField label="Period name" htmlFor={id + "name"}>
        <Input id={id + "name"} name="name" maxLength={100} defaultValue={period?.name} required />
      </FormField>
      <FormField label="Start date" htmlFor={id + "start"}>
        <Input id={id + "start"} name="start" type="date" defaultValue={period?.startDate} required />
      </FormField>
      <FormField label="End date" htmlFor={id + "end"}>
        <Input id={id + "end"} name="end" type="date" defaultValue={period?.endDate} required />
      </FormField>
    </SaveDialog>
  }
  if (editor.kind !== "grants" && editor.kind !== "adjustments") return null
  const { balance, kind } = editor
  return <SaveDialog title={kind === "grants" ? "Opening grant" : "Adjust balance"} onClose={close} save={async data => {
    const change = {
      employeeId: balance?.employeeId ?? get(data, "employee"), leaveTypeId: balance?.leaveTypeId ?? type,
      leavePeriodId: balance?.leavePeriodId ?? get(data, "period"), days: Number(get(data, "days")), reason: get(data, "reason").trim(),
    }
    const payload = JSON.stringify(change)
    if (request.current?.payload !== payload) request.current = { payload, key: crypto.randomUUID() }
    await balanceApi.change(company, kind, { ...change, idempotencyKey: request.current.key })
    refresh()
  }}>
    {balance ? <p>{balance.employeeName} · {balance.leaveTypeName} · {balance.leavePeriodName}</p> : <>
      <FormField label="Employee" htmlFor={id + "employee"}>
        <SearchableSelect id={id + "employee"} name="employee" required placeholder="Select employee"
        options={options.employees.map(item => ({ value: item.id, label: `${item.name} · ${item.employeeNumber}` }))} />
      </FormField>
      <FormField label="Leave type" htmlFor={id + "type"}>
        <SearchableSelect id={id + "type"} value={type} onValueChange={nextValue => setType(nextValue)} required
        placeholder="Select leave type"
        options={types.map(item => ({ value: item.id, label: item.name }))} />
      </FormField>
      <FormField label="Leave period" htmlFor={id + "period"}>
        <SearchableSelect key={type} id={id + "period"} name="period" required placeholder="Select leave period"
        options={options.periods.filter(item => item.leaveTypeId === type).map(item => ({ value: item.id, label: item.name }))} />
      </FormField>
    </>}
    <FormField label="Days" htmlFor={id + "days"}>
      <Input id={id + "days"} name="days" type="number" step="0.01" min={kind === "grants" ? 0.01 : -100000} max={100000} required />
    </FormField>
    <FormField label="Reason" htmlFor={id + "reason"}>
      <Input id={id + "reason"} name="reason" maxLength={500} required />
    </FormField>
  </SaveDialog>
}

function Ledger({ company, balance, close }: { company: string; balance: Balance; close: () => void }) {
  const history = useQuery({ queryKey: ["leave-balances", company, "history", balance.employeeId, balance.leavePeriodId], retry: false,
    queryFn: ({ signal }) => balanceApi.history(company, signal, balance) })
  return <Dialog title="Balance history" size="lg" onClose={close}>
    <p className="mb-4">{balance.employeeName} · {balance.leaveTypeName} · {balance.leavePeriodName}</p>
    {history.isPending ? <LoadingState className="p-0">Loading ledger…</LoadingState> : history.error ? <ErrorState className="p-4" message={history.error.message} onRetry={() => void history.refetch()} />
      : !history.data.length ? <p>No ledger entries.</p> : <DirectoryRows label="Recent ledger entries" rows={history.data} columns={[
        { key: "entry", label: "Entry", primary: true, cell: row => <>
          {row.overtimeSourceId ? row.entryType.replace(/^Overtime/, "CTO ") : row.entryType === "OpeningGrant" ? "Opening grant" : row.entryType}
          {row.expiresOn && <div className="text-muted-foreground">CTO expiry {row.expiresOn}</div>}
        </> },
        { key: "granted", label: "Granted", cell: row => row.grantedDelta },
        { key: "adjusted", label: "Adjusted", cell: row => row.adjustedDelta },
        { key: "reserved", label: "Reserved", cell: row => row.reservedDelta },
        { key: "consumed", label: "Consumed", cell: row => row.consumedDelta },
        { key: "reason", label: "Reason", cell: row => row.reason ?? "" },
        { key: "date", label: "Recorded", cell: row => new Date(row.createdAtUtc).toLocaleString() },
      ]} />}
  </Dialog>
}

function CompanyBalances({ company, canWrite }: { company: string; canWrite: boolean }) {
  const [employee, setEmployee] = useState("")
  const [editor, setEditor] = useState<Editor>()
  const [history, setHistory] = useState<Balance>()
  const [creditEditor, setCreditEditor] = useState(false)
  const client = useQueryClient()
  const options = useQuery({ queryKey: ["leave-balances", company, "options"], retry: false,
    queryFn: ({ signal }) => balanceApi.options(company, signal) })
  const balances = useQuery({ queryKey: ["leave-balances", company, "list", employee], retry: false,
    queryFn: ({ signal }) => balanceApi.list(company, signal, employee) })
  const refresh = () => { void client.invalidateQueries({ queryKey: ["leave-balances", company] }) }
  const error = options.error ?? balances.error
  if (error) return <Alert variant="destructive">{error.message}</Alert>
  if (!options.data || !balances.data) return <LoadingState className="p-0">Loading leave balances…</LoadingState>
  return <>
    {!canWrite && <Alert>Choose this company as the write company to make changes.</Alert>}
    <DirectorySurface title="Leave periods" toolbar={canWrite && <Button onClick={() => setEditor({ kind: "period" })}>New period</Button>}>
      {options.data.periods.length ? <DirectoryRows label="Leave periods" rows={options.data.periods} columns={[
        { key: "name", label: "Period", primary: true, cell: period => period.name },
        { key: "type", label: "Leave type", cell: period => period.leaveTypeName },
        { key: "dates", label: "Dates", cell: period => `${period.startDate} to ${period.endDate}` },
        ...(canWrite ? [{ key: "actions", label: "Actions", actions: true, cell: (period: Period) => <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditor({ kind: "period", period })}>Edit</Button>
          <Button variant="outline" size="sm" onClick={() => setEditor({ kind: "delete", period })}>Delete</Button>
        </div> }] : []),
      ]} /> : <div className="p-4"><EmptyState title="No leave periods." /></div>}
    </DirectorySurface>
    <DirectorySurface title="Employee balances" toolbar={<div className="flex flex-wrap items-center gap-2">
      <SearchableSelect aria-label="Filter by employee" className="w-auto" value={employee}
        onValueChange={nextValue => setEmployee(nextValue)} placeholder="All employees"
        options={options.data.employees.map(item => ({ value: item.id, label: `${item.name} · ${item.employeeNumber}` }))} />
      {canWrite && <Button onClick={() => setEditor({ kind: "grants" })}>Opening grant</Button>}
      {canWrite && <Button variant="outline" onClick={() => setCreditEditor(true)}>Credit operations</Button>}
    </div>}>
      <BalanceTable rows={balances.data} action={balance => <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setHistory(balance)}>History</Button>
        {canWrite && <Button variant="outline" size="sm" onClick={() => setEditor({ kind: "adjustments", balance })}>Adjust</Button>}
      </div>} />
    </DirectorySurface>
    {editor && canWrite && <BalanceEditor company={company} editor={editor} options={options.data} refresh={refresh} close={() => setEditor(undefined)} />}
    {history && <Ledger company={company} balance={history} close={() => setHistory(undefined)} />}
    {creditEditor && canWrite && <LeaveCreditDialog company={company} options={options.data} refresh={refresh} close={() => setCreditEditor(false)} />}
  </>
}

export default function LeaveBalanceAdminPage() {
  const { company, writeCompany, generation } = useLeaveCompany()
  return <div className="space-y-6">
    <PageHeader title="Leave Balances" description="Manage leave periods, opening grants, adjustments, and ledger history." />
    {company ? <CompanyBalances key={`${company}/${generation}`} company={company} canWrite={writeCompany === company} />
      : <Alert>Select a company to administer leave balances.</Alert>}
  </div>
}
