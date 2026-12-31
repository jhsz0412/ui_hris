import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { overtimeApi, type OvertimePolicy, type OvertimeRules, type PolicyChoice, type PolicyOptions } from "./overtime-api"

const switches = {
  allowBeforeShift: "Allow pre-shift overtime",
  allowAfterShift: "Allow post-shift overtime",
  allowRestDays: "Allow rest-day overtime",
  allowHolidays: "Allow holiday overtime",
  requiresReason: "Require filing reason",
  requiresAttachment: "Require attachment",
  requiresApproval: "Require centralized approval",
  requiresVerificationEvidence: "Require verification evidence",
  allowPartialApproval: "Allow partial approval",
  allowPolicyExceptions: "Allow authorized policy exceptions",
  allowPaidOvertime: "Allow paid overtime",
} as const

const limits = {
  advanceFilingDays: ["Maximum days to file in advance", 0, 366],
  retroactiveFilingDays: ["Maximum retroactive filing days", 0, 366],
  minimumMinutes: ["Minimum minutes per request", 1, 1440],
  maximumDailyMinutes: ["Maximum minutes per day", 1, 1440],
  maximumWeeklyMinutes: ["Maximum minutes per week", 1, 10080],
  maximumMonthlyMinutes: ["Maximum minutes per month", 1, 44640],
} as const

const ctoNumbers = {
  creditMinutes: ["Credit minutes per conversion", 1440],
  overtimeMinutes: ["Overtime minutes per conversion", 1440],
  minutesPerLeaveDay: ["Minutes per leave day", 1440],
  maximumCreditMinutes: ["Maximum credit minutes per disposition", 44640],
  expiresAfterDays: ["Days until credit expires", 3660],
} as const

const switchKeys = Object.keys(switches) as (keyof typeof switches)[]
const limitKeys = Object.keys(limits) as (keyof typeof limits)[]
const ctoKeys = Object.keys(ctoNumbers) as (keyof typeof ctoNumbers)[]

export default function OvertimePoliciesPage() {
  const companies = useCompanyIds()
  const company = companies.length === 1 ? companies[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const canManage = usePermission("overtime.policies.manage")

  return <div className="space-y-6">
    <PageHeader title="Overtime Policies" description="Set eligibility, filing rules, approvals, and compensation options." />
    {company ? <Policies key={`${company}:${generation}`} company={company} manage={canManage && company === writable} />
      : <Alert>Select one company to view its overtime policies.</Alert>}
  </div>
}

function Policies({ company, manage }: { company: string; manage: boolean }) {
  const key = ["overtime", company, "policies"]
  const client = useQueryClient()
  const [selected, setSelected] = useState<OvertimePolicy>()
  const [editing, setEditing] = useState(false)
  const policies = useQuery({ queryKey: key, queryFn: ({ signal }) => overtimeApi.policies(company, signal) })
  const options = useQuery({ queryKey: ["overtime", company, "policy-options"], enabled: editing || !!selected,
    queryFn: ({ signal }) => overtimeApi.policyOptions(company, signal) })

  return <>
    {policies.error && <Alert variant="destructive">{policies.error.message}</Alert>}
    <DirectorySurface title="Policy revisions" toolbar={manage && <Button disabled={policies.isPending} onClick={() => {
      setSelected(policies.data?.[0])
      setEditing(true)
    }}>New revision</Button>}>
      {policies.isPending ? <LoadingState rows={3}>Loading policies…</LoadingState>
        : policies.data?.length ? <DirectoryRows rows={policies.data} label="Overtime policy revisions" columns={[
          { key: "name", label: "Policy", primary: true, cell: policy => policy.name },
          { key: "date", label: "Effective from", cell: policy => policy.effectiveFrom ?? "Starter template" },
          { key: "cto", label: "CTO", cell: policy => policy.rules.cto ? "Enabled" : "Disabled" },
          { key: "view", label: "Actions", actions: true, cell: policy => <Button variant="outline"
            onClick={() => setSelected(policy)}>View settings</Button> },
        ]} /> : <div className="p-4"><EmptyState title="No policy revisions." /></div>}
    </DirectorySurface>
    {(editing || selected) && <Dialog title={editing ? "Publish overtime policy revision" : selected!.name}
      size="lg" onClose={() => { setEditing(false); setSelected(undefined) }}>
      {options.error ? <ErrorState className="p-4" message={options.error.message} onRetry={() => void options.refetch()} />
        : options.data ? <PolicyForm source={selected} options={options.data} editing={editing} save={async input => {
          await overtimeApi.publishPolicy(company, input)
          await client.invalidateQueries({ queryKey: key })
          setEditing(false)
          setSelected(undefined)
        }} /> : <LoadingState className="p-0">Loading policy options…</LoadingState>}
    </Dialog>}
  </>
}

function Classifications({ label, name, options, selected }: {
  label: string; name: string; options: PolicyChoice[]; selected?: string[]
}) {
  return <fieldset className="space-y-2">
    <legend className="font-medium">{label}</legend>
    <p className="text-muted-foreground">Leave all unchecked to allow any eligible classification.</p>
    <div className="grid max-h-44 gap-2 overflow-auto sm:grid-cols-2">
      {options.map(option => <label key={option.id} className="flex items-center gap-2">
        <Checkbox name={name} value={option.id} defaultChecked={selected?.includes(option.id)} />{option.name}
      </label>)}
    </div>
  </fieldset>
}

type PublishInput = Omit<OvertimePolicy, "id"> & { operationId: string }

function PolicyForm({ source, options, editing, save }: {
  source?: OvertimePolicy; options: PolicyOptions; editing: boolean; save: (input: PublishInput) => Promise<void>
}) {
  const rules = source?.rules
  const [ctoEnabled, setCtoEnabled] = useState(!!rules?.cto)
  const [rounding, setRounding] = useState(rules?.rounding ?? 0)
  const lastSubmit = useRef<{ payload: string; id: string } | null>(null)
  const publish = useMutation({ mutationFn: save })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing || publish.isPending) return
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? "").trim()
    const number = (name: string) => value(name) === "" ? null : Number(value(name))
    const input = {
      name: value("name"), effectiveFrom: value("effectiveFrom"),
      rules: {
        ...Object.fromEntries(switchKeys.map(key => [key, form.has(key)])),
        ...Object.fromEntries(limitKeys.map(key => [key, number(key)])),
        employmentTypeIds: form.getAll("employmentTypeIds").map(String),
        employmentStatusIds: form.getAll("employmentStatusIds").map(String),
        minimumUnpaidBreakMinutes: number("minimumUnpaidBreakMinutes") ?? 0,
        rounding,
        roundingIncrementMinutes: rounding ? Number(value("roundingIncrementMinutes")) : 1,
        cto: ctoEnabled ? {
          ...Object.fromEntries(ctoKeys.map(key => [key, Number(value(key))])),
          leaveTypeId: value("leaveTypeId"), authorizationReference: value("authorizationReference"),
        } : null,
      } as OvertimeRules,
    }
    const payload = JSON.stringify(input)
    if (lastSubmit.current?.payload !== payload) lastSubmit.current = { payload, id: crypto.randomUUID() }
    publish.mutate({ ...input, operationId: lastSubmit.current.id })
  }

  return <form className="space-y-4 text-sm" onSubmit={submit}>
    {publish.error && <Alert variant="destructive">{publish.error.message}</Alert>}
    <fieldset className="space-y-4" disabled={!editing || publish.isPending}>
      {editing && <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Policy name"><Input name="name" required maxLength={120} defaultValue={source?.name} /></FormField>
        <FormField label="Effective from"><Input name="effectiveFrom" type="date" required /></FormField>
      </div>}
      <Classifications label="Employment types" name="employmentTypeIds" options={options.employmentTypes} selected={rules?.employmentTypeIds} />
      <Classifications label="Employment statuses" name="employmentStatusIds" options={options.employmentStatuses} selected={rules?.employmentStatusIds} />
      <div className="grid gap-2 sm:grid-cols-2">
        {switchKeys.map(key => <label key={key} className="flex items-center gap-2">
          <Checkbox name={key} defaultChecked={rules?.[key] ?? (key === "requiresApproval" || key === "requiresReason")} />{switches[key]}
        </label>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {limitKeys.map(key => <FormField key={key} label={limits[key][0]}>
          <Input name={key} type="number" min={limits[key][1]} max={limits[key][2]} defaultValue={rules?.[key] ?? ""} />
        </FormField>)}
        <FormField label="Minimum unpaid break minutes">
          <Input name="minimumUnpaidBreakMinutes" type="number"
          min={0} max={1439} defaultValue={rules?.minimumUnpaidBreakMinutes ?? 0} />
        </FormField>
        <FormField label="Rounding">
          <Select value={rounding} onChange={e => setRounding(Number(e.target.value))}>
          <option value={0}>None</option><option value={1}>Down</option><option value={2}>Nearest</option><option value={3}>Up</option>
        </Select>
        </FormField>
        {rounding !== 0 && <FormField label="Rounding increment (minutes)">
          <Input name="roundingIncrementMinutes"
          type="number" min={1} max={60} required defaultValue={rules?.roundingIncrementMinutes ?? 1} />
        </FormField>}
      </div>
      <label className="flex items-center gap-2"><Checkbox checked={ctoEnabled} onChange={e => setCtoEnabled(e.target.checked)} />Enable CTO</label>
      {ctoEnabled && <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Leave entitlement">
          <Select name="leaveTypeId" required defaultValue={rules?.cto?.leaveTypeId ?? ""}>
          <option value="">Select a Leave type</option>{options.leaveTypes.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </Select>
        </FormField>
        <FormField label="Verified legal and company authorization reference">
          <Input name="authorizationReference"
          required maxLength={500} defaultValue={rules?.cto?.authorizationReference} />
        </FormField>
        {ctoKeys.map(key => <FormField key={key} label={ctoNumbers[key][0]}>
          <Input name={key} type="number" min={1} max={ctoNumbers[key][1]} required defaultValue={rules?.cto?.[key]} />
        </FormField>)}
      </div>}
    </fieldset>
    {editing && <Button type="submit" disabled={publish.isPending}>{publish.isPending ? "Publishing…" : "Publish revision"}</Button>}
  </form>
}
