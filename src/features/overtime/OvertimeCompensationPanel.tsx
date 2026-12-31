import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { apiRequest } from "@/services/api-client"
import { useWriteCompanyId } from "@/services/company-context"
import { compensationStatuses, type VerificationRevision } from "./verification-api"

const path = "/api/overtime/compensation"
const kinds = ["Payroll", "CTO"]
const actions = ["Record handoff", "Confirm settlement", "Reverse disposition", "Reconcile CTO"]

type Disposition = {
  id: string; version: number; kind: number; status: number; expiresOn: string | null; leaveLedgerEntryId: string | null;
  reference: string | null; remarks: string; recordedAt: string; source: { eligibleMinutes: number; ctoDays: number | null }
}

function latestDisposition(history?: Disposition[]) {
  const heads = new Map<string, Disposition>()
  for (const entry of history ?? []) heads.set(entry.id, entry)
  return [...heads.values()].find(entry => entry.status !== 3) ?? history?.at(-1)
}

export function PayrollHandoffExport({ company }: { company: string }) {
  const canExport = usePermission("overtime.payroll.manage")
  const download = useMutation({ mutationFn: async () => {
    const records: unknown[] = []
    for (let offset = 0;; offset += 100) {
      const page = await apiRequest<unknown[]>(`${path}/payroll?offset=${offset}`, { companyId: company })
      records.push(...page)
      if (page.length < 100) break
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(records, null, 2)], { type: "application/json" }))
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = "overtime-payroll-handoffs.json"
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  } })
  if (!canExport) return null
  return <div className="space-y-2">
    {download.error && <Alert variant="destructive">{download.error.message}</Alert>}
    <Button variant="outline" disabled={download.isPending} onClick={() => download.mutate()}>Export pending Payroll handoffs</Button>
  </div>
}

export function OvertimeCompensationPanel({ company, verification }: { company: string; verification: VerificationRevision }) {
  const client = useQueryClient()
  const writable = useWriteCompanyId() === company
  const read = usePermission("overtime.compensation.read")
  const manage = usePermission("overtime.compensation.manage") && writable
  const payroll = usePermission("overtime.payroll.manage") && writable
  const reconcile = usePermission("overtime.cto.reconcile") && writable
  const [selected, setSelected] = useState<number>()
  const operation = useRef<{ key: string; id: string } | null>(null)
  const key = ["overtime", company, "compensation", verification.record.id]
  const route = `${path}/${verification.record.id}`
  const history = useQuery({ queryKey: key, enabled: read, queryFn: ({ signal }) =>
    apiRequest<Disposition[]>(route, { companyId: company, signal }),
    refetchInterval: query => {
      const current = latestDisposition(query.state.data)
      return current?.kind === 1 && (current.status === 0 || current.status === 5) ? 5000 : false
    },
  })
  const latest = latestDisposition(history.data)
  const choices = latest?.kind === 0 ? [
    ...(latest.status === 0 && payroll ? [0] : []), ...(latest.status === 1 && payroll ? [1] : []),
    ...(manage && (latest.status === 0 || payroll && (latest.status === 1 || latest.status === 2)) ? [2] : []),
  ] : latest ? [
    ...(manage && (latest.status === 0 || latest.status === 4) ? [2] : []), ...(latest.status === 7 && reconcile ? [3] : []),
  ] : []
  const canPrepare = history.isSuccess && manage && (!latest || latest.status === 3) && verification.record.verifiedMinutes > 0 &&
    (verification.allowsPayroll || verification.allowsCto)
  const save = useMutation({ mutationFn: async (payload: { body: object; target: string }) => {
    const input = JSON.stringify(payload)
    if (operation.current?.key !== input) operation.current = { key: input, id: crypto.randomUUID() }
    await apiRequest(payload.target, { companyId: company, method: "POST", body: { ...payload.body, operationId: operation.current.id } })
    await client.invalidateQueries({ queryKey: key })
    setSelected(undefined)
  } })

  if (!read) return null

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const remarks = String(values.get("remarks") ?? "")
    const reference = values.get("reference")
    if (selected === -1) save.mutate({ target: route,
      body: { verificationVersion: verification.version, kind: Number(values.get("kind")), remarks, authorizationReference: reference } })
    else if (latest && selected !== undefined) save.mutate({ target: `${route}/${latest.id}`,
      body: { version: latest.version, action: selected, remarks, reference,
        remainingCtoDays: selected === 3 ? Number(values.get("days")) : null } })
  }

  return <section className="space-y-3 rounded-lg border p-3" aria-label="Compensation disposition">
    <h3 className="text-base font-medium">Compensation disposition</h3>
    {(history.error || save.error) && <Alert variant="destructive">{(history.error ?? save.error)?.message}</Alert>}
    {history.isPending && <LoadingState className="p-0">Loading compensation history…</LoadingState>}
    {history.data?.length ? <ol className="space-y-2">{history.data.map(entry => <li key={`${entry.id}:${entry.version}`}>
      <p>{kinds[entry.kind]} · {compensationStatuses[entry.status]} · {entry.source.eligibleMinutes} eligible minutes
        {entry.source.ctoDays !== null && ` · ${entry.source.ctoDays} Leave days`}{entry.expiresOn && ` · Expires ${entry.expiresOn}`}</p>
      <p className="text-muted-foreground">{entry.remarks}{entry.reference && ` · ${entry.reference}`}</p>
    </li>)}</ol> : history.isSuccess && <p>No compensation disposition.</p>}
    <div className="flex flex-wrap gap-2">
      {canPrepare && <Button variant="outline" onClick={() => setSelected(-1)}>Prepare compensation</Button>}
      {choices.map(action => <Button key={action} variant="outline" onClick={() => setSelected(action)}>{actions[action]}</Button>)}
    </div>
    {selected !== undefined && <form key={selected} className="space-y-2" onSubmit={submit}>
      {selected === -1 && <FormField label="Compensation path">
        <Select name="kind">
        {verification.allowsPayroll && <option value={0}>Payroll</option>}{verification.allowsCto && <option value={1}>CTO</option>}
      </Select>
      </FormField>}
      <FormField label="Reason"><Input name="remarks" required maxLength={500} /></FormField>
      {(selected === -1 && verification.allowsCto || selected !== -1) && <FormField label={selected === -1 ? "Verified CTO authorization reference" : "External confirmation reference"}>
        <Input name="reference" maxLength={200} required={selected === 0 || selected === 1 || selected === 3 ||
          selected === 2 && latest?.kind === 0 && latest.status !== 0} />
      </FormField>}
      {selected === 3 && <FormField label="Unused Leave days to remove">
        <Input name="days" type="number" min={0}
        max={latest?.source.ctoDays ?? undefined} step={0.01} required />
      </FormField>}
      <Button type="submit" disabled={save.isPending}>Confirm compensation action</Button>
    </form>}
  </section>
}
