import { FormField } from "@/components/ui/form-field"
import { useState, type FormEvent } from "react"
import { DirectoryRows } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { SearchableMultiSelect } from "@/components/ui/searchable-select"
import { Select } from "@/components/ui/select"
import { balanceApi, type CreditRun } from "./leave-balance-api"

export function LeaveCreditDialog({ company, options, refresh, close }: {
  company: string; options: Awaited<ReturnType<typeof balanceApi.options>>; refresh: () => void; close: () => void
}) {
  const [operation, setOperation] = useState(1)
  const [employees, setEmployees] = useState<string[]>([])
  const [preview, setPreview] = useState<CreditRun>()
  const [rows, setRows] = useState<Awaited<ReturnType<typeof balanceApi.credits>>>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [executed, setExecuted] = useState(false)

  async function run(input: CreditRun, execute: boolean) {
    setBusy(true)
    setError("")
    try {
      setRows(await balanceApi.credits(company, input, execute))
      setPreview(input)
      setExecuted(execute)
      if (execute) refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The credit operation failed.")
    } finally {
      setBusy(false)
    }
  }

  function previewRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPreview(undefined)
    setRows([])
    void run({
      operation, employeeIds: employees, periodId: String(form.get("period")), effectiveDate: String(form.get("date")),
      operationId: crypto.randomUUID(),
      ...(operation === 1 ? { days: Number(form.get("days")), reason: String(form.get("reason")) } : {}),
    }, false)
  }

  return <Dialog title="Leave credit operations" size="lg" onClose={() => { if (!busy) close() }}>
    <form className="space-y-4" onSubmit={previewRun} onChange={() => setPreview(undefined)}>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <FormField label="Operation">
          <Select value={operation} onChange={event => setOperation(Number(event.target.value))}>
          <option value={1}>Bulk allocation</option><option value={2}>Scheduled accrual</option>
          <option value={3}>Carryover to selected period</option><option value={4}>Expire unused credits</option>
        </Select>
        </FormField>
        <FormField label="Leave period">
          <Select name="period" required defaultValue="">
          <option value="" disabled>Choose a period</option>
          {options.periods.map(period => <option key={period.id} value={period.id}>{period.leaveTypeName} · {period.name}</option>)}
        </Select>
        </FormField>
        <FormField label="Effective date"><Input name="date" type="date" required /></FormField>
        <div className="sm:col-span-2">
          <FormField label="Employees" htmlFor="leave-credit-employees">
            <SearchableMultiSelect id="leave-credit-employees" value={employees} disabled={busy}
            placeholder={operation === 1 ? "Select employees" : "All eligible employments"}
            onValueChange={value => { setEmployees(value); setPreview(undefined) }}
            options={options.employees.map(item => ({ value: item.id, label: `${item.name} · ${item.employeeNumber}` }))} />
          </FormField>
        </div>
        {operation === 1 && <>
          <FormField label="Days per employee"><Input name="days" type="number" min={0.01} step={0.01} required /></FormField>
          <FormField label="Reason"><Input name="reason" maxLength={500} required /></FormField>
        </>}
      </fieldset>
      {error && <Alert variant="destructive">{error}</Alert>}
      {preview && (rows.length ? <DirectoryRows label="Credit operation results"
        rows={rows.map(row => ({ ...row, id: row.employeeId }))}
        columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => row.employeeName },
          { key: "days", label: "Days", cell: row => row.days },
          { key: "status", label: "Status", cell: row => row.status },
        ]} /> : <p>No matching balances or employments.</p>)}
      <div className="flex justify-end gap-2">
        <Button type="submit" variant="outline" disabled={busy || (operation === 1 && !employees.length)}>Preview credits</Button>
        <Button type="button" disabled={busy || !preview || executed || !rows.some(row => row.status === "Ready")}
          onClick={() => { if (preview) void run(preview, true) }}>Execute credit operation</Button>
      </div>
    </form>
  </Dialog>
}
