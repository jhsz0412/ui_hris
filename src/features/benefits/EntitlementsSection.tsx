import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyState } from "@/components/ui/empty-state"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { benefitsApi as api, type BenefitEnrollment, type BenefitEntitlement } from "./benefits-api"

const entryTypes = ["", "Grant", "Carryover", "Adjustment", "Reservation", "Utilization", "Release", "Reversal", "Expiration"]
const amount = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

export function EntitlementsSection({ company, enrollments, manage }: {
  company: string
  enrollments: BenefitEnrollment[]
  manage: boolean
}) {
  const [selectedId, setSelectedId] = useState<string>()
  const [creating, setCreating] = useState(false)
  const query = useQuery({
    queryKey: ["benefits", company, "entitlements"],
    queryFn: ({ signal }) => api.entitlements(company, signal),
  })
  const selected = query.data?.find(row => row.id === selectedId)
  const openEnrollments = enrollments.filter(row => row.status <= 3 && (row.administrationMethod === 1 ||
    row.administrationMethod === 4 || row.administrationMethod === 5))
  return <DirectorySurface title="Entitlements and utilization"
    summary="Company-administered balances for eligible enrollments."
    toolbar={manage && openEnrollments.length > 0
      ? <Button onClick={() => setCreating(true)}>New entitlement</Button> : undefined}>
    {query.error && <Alert variant="destructive">{query.error.message}</Alert>}
    {query.isPending && <LoadingState rows={3}>Loading entitlements…</LoadingState>}
    {query.data?.length === 0 && <div className="p-4"><EmptyState title="No entitlements recorded." /></div>}
    {!!query.data?.length && <DirectoryRows label="Benefit entitlements" rows={query.data} columns={[
      { key: "employee", label: "Employee", primary: true, cell: row => row.employeeName },
      { key: "plan", label: "Entitlement", cell: row => <>{row.name}<div className="text-muted-foreground">
        {row.planName} · {row.unit === 1 ? row.currency ?? "PHP" : "Quantity"}{!row.isActive && " · Inactive"}</div></> },
      { key: "available", label: "Available", cell: row => amount.format(row.totalAvailable) },
      { key: "reserved", label: "Reserved", cell: row => amount.format(row.totalReserved) },
      { key: "utilized", label: "Utilized", cell: row => amount.format(row.totalUtilized) },
      { key: "history", label: "Actions", actions: true, cell: row =>
        <Button variant="outline" onClick={() => setSelectedId(row.id)}>View ledger</Button> },
    ]} />}
    {creating && <NewEntitlement company={company} enrollments={openEnrollments} close={() => setCreating(false)} />}
    {selected && <EntitlementLedger key={selected.id} company={company} entitlement={selected}
      manage={manage} close={() => setSelectedId(undefined)} />}
  </DirectorySurface>
}

function NewEntitlement({ company, enrollments, close }: {
  company: string
  enrollments: BenefitEnrollment[]
  close: () => void
}) {
  const client = useQueryClient()
  const [enrollmentId, setEnrollmentId] = useState("")
  const [carryover, setCarryover] = useState(false)
  const enrollment = enrollments.find(row => row.id === enrollmentId)
  const mutation = useMutation({
    mutationFn: (form: FormData) => api.createEntitlement(company, {
      enrollmentId,
      code: String(form.get("code")),
      name: String(form.get("name")),
      unit: Number(form.get("unit")),
      periodType: Number(form.get("periodType")),
      periodAmount: Number(form.get("periodAmount")),
      effectiveFrom: String(form.get("effectiveFrom")),
      effectiveTo: String(form.get("effectiveTo")),
      prorateByDays: form.has("prorate"),
      allowsCarryover: carryover,
      maxCarryoverAmount: Number(form.get("carryoverLimit")),
      carryoverExpiryDays: Number(form.get("carryoverDays")) || null,
    }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["benefits", company, "entitlements"] })
      close()
    },
  })
  return <Dialog title="New entitlement" size="lg" onClose={close}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <form onSubmit={event => { event.preventDefault(); mutation.mutate(new FormData(event.currentTarget)) }}>
      <fieldset className="grid gap-3 sm:grid-cols-2" disabled={mutation.isPending}>
        <FormField className="sm:col-span-2" label="Enrollment">
          <Select required value={enrollmentId} onChange={event => setEnrollmentId(event.target.value)}>
            <option value="">Select an enrollment</option>
            {enrollments.map(row => <option key={row.id} value={row.id}>{row.employeeName} · {row.planName}</option>)}
          </Select>
        </FormField>
        <FormField label="Code"><Input name="code" required maxLength={50} /></FormField>
        <FormField label="Name"><Input name="name" required maxLength={150} /></FormField>
        <FormField label="Unit">
          <Select name="unit">
          <option value="1">Currency</option><option value="2">Quantity</option>
        </Select>
        </FormField>
        <FormField label="Period">
          <Select name="periodType">
          <option value="1">Monthly</option><option value="2">Quarterly</option>
          <option value="3">Semiannual</option><option value="4">Annual</option>
          <option value="5">One-time or custom date range</option>
        </Select>
        </FormField>
        <FormField label="Amount per period">
          <Input name="periodAmount" type="number" min="0.01" step="0.01" required />
        </FormField>
        <FormField label="Effective from">
          <Input name="effectiveFrom" type="date" required
          min={enrollment?.coverageStartDate} max={enrollment?.coverageEndDate ?? undefined} />
        </FormField>
        <FormField label="Effective to">
          <Input name="effectiveTo" type="date" required
          min={enrollment?.coverageStartDate} max={enrollment?.coverageEndDate ?? undefined} />
        </FormField>
        <label className="flex items-center gap-2"><Checkbox name="prorate" />Prorate by covered days</label>
        <label className="flex items-center gap-2"><Checkbox checked={carryover}
          onChange={event => setCarryover(event.target.checked)} />Carry over unused balance</label>
        {carryover && <>
          <FormField label="Maximum carryover">
            <Input name="carryoverLimit" required type="number" min="0.01" step="0.01" />
          </FormField>
          <FormField label="Days before carryover expires">
            <Input name="carryoverDays" type="number" min="1" max="366" />
          </FormField>
        </>}
        <div className="sm:col-span-2"><Button type="submit">Create entitlement</Button></div>
      </fieldset>
    </form>
  </Dialog>
}

function EntitlementLedger({ company, entitlement, manage, close }: {
  company: string
  entitlement: BenefitEntitlement
  manage: boolean
  close: () => void
}) {
  const client = useQueryClient()
  const [operationKey, setOperationKey] = useState(() => crypto.randomUUID())
  const key = ["benefits", company, "entitlements", entitlement.id, "ledger"]
  const ledger = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.entitlementLedger(company, entitlement.id, signal),
  })
  const adjust = useMutation({
    mutationFn: (input: { amount: number; reason: string }) =>
      api.adjustEntitlement(company, entitlement.id, { ...input, idempotencyKey: operationKey }),
    onSuccess: async () => {
      setOperationKey(crypto.randomUUID())
      await client.invalidateQueries({ queryKey: ["benefits", company, "entitlements"] })
    },
  })
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    try {
      await adjust.mutateAsync({ amount: Number(values.get("amount")), reason: String(values.get("reason")) })
      form.reset()
    } catch {
      // The mutation error is displayed with the form.
    }
  }
  return <Dialog title={entitlement.name + " ledger"} size="lg" onClose={close}>
    <div className="space-y-4">
      <DirectoryRows label="Entitlement periods" rows={entitlement.periods} columns={[
        { key: "period", label: "Period", primary: true, cell: row => row.periodStartDate + " to " + row.periodEndDate },
        { key: "status", label: "Status", cell: row => row.status === 1 ? "Open" : "Closed" },
        { key: "grant", label: "Granted", cell: row => amount.format(row.grantedAmount) },
        { key: "carry", label: "Carryover", cell: row => amount.format(row.carryoverAmount) },
        { key: "expired", label: "Expired", cell: row => amount.format(row.expiredAmount) },
        { key: "available", label: "Available", cell: row => amount.format(row.availableAmount) },
      ]} />
      {ledger.error && <Alert variant="destructive">{ledger.error.message}</Alert>}
      {ledger.isPending && <LoadingState className="p-0">Loading transactions…</LoadingState>}
      {ledger.data?.length === 0 && <p>No transactions recorded.</p>}
      {!!ledger.data?.length && <DirectoryRows label="Entitlement transactions" rows={ledger.data} columns={[
        { key: "type", label: "Transaction", primary: true, cell: row => entryTypes[row.entryType] ?? row.entryType },
        { key: "date", label: "Effective date", cell: row => row.effectiveDate },
        { key: "amount", label: "Amount", cell: row => amount.format(row.amount) },
        { key: "reason", label: "Reason", cell: row => row.reason ?? "—" },
      ]} />}
      {manage && entitlement.isActive && entitlement.periods.some(period => period.status === 1) &&
        <form onSubmit={submit} className="space-y-2">
          {adjust.error && <Alert variant="destructive">{adjust.error.message}</Alert>}
          {adjust.isSuccess && <p role="status">Adjustment recorded.</p>}
          <fieldset disabled={adjust.isPending} className="flex flex-wrap items-end gap-3">
            <FormField label="Adjustment amount"><Input name="amount" type="number" step="0.01" required /></FormField>
            <FormField label="Reason"><Input name="reason" required maxLength={1000} /></FormField>
            <Button type="submit">Record adjustment</Button>
          </fieldset>
        </form>}
    </div>
  </Dialog>
}
