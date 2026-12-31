import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarDays, Calculator, Pencil, Plus, Power, PowerOff } from "lucide-react"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanies } from "@/features/organization/companies/company-api"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { HttpError } from "@/services/http"
import {
  leaveApi,
  type LeavePolicyOptions,
  type LeavePolicySettings,
  type LeavePreviewInput,
  type LeavePreviewResult,
  type LeaveType,
  type LeaveTypePayload,
} from "./leave-api"

const title = "Leave Types"
const defaultSettings: LeavePolicySettings = {
  annualEntitlementDays: null, creditMethod: 0, minimumTenureMonths: 0, jobClassification: null,
  allowFullDay: true, allowHalfDay: true, allowHourly: false, maximumAdvanceDays: null,
  maximumCarryoverDays: null, creditExpirationDays: null,
}

function PolicyNumber({ label, value, onChange, min = 1, max, step = 1, required }: {
  label: string; value: number | null; onChange: (value: number | null) => void
  min?: number; max: number; step?: number; required?: boolean
}) {
  return <FormField label={label}>
    <Input type="number" min={min} max={max} step={step}
    required={required} value={value ?? ""} onChange={event => onChange(event.target.value === "" ? null : Number(event.target.value))} />
  </FormField>
}

function eligibilitySummary(type: LeaveType, options: LeavePolicyOptions) {
  const overrides = type.eligibility.map(item => {
    const employmentType = options.employmentTypes.find(value => value.id === item.employmentTypeId)
    return (employmentType?.name ?? "Unavailable type") + (item.isEligible ? " eligible" : " not eligible")
  })
  return ["Default: " + (type.defaultEligible ? "eligible" : "not eligible"), ...overrides].join(" · ")
}

export function LeaveTypeFormDialog({ leaveType, options, companyId, onClose, onSaved }: {
  leaveType?: LeaveType
  options: LeavePolicyOptions
  companyId: string
  onClose: () => void
  onSaved: (type: LeaveType) => void
}) {
  const prefix = useId()
  const [code, setCode] = useState(leaveType?.code ?? "")
  const [name, setName] = useState(leaveType?.name ?? "")
  const [description, setDescription] = useState(leaveType?.description ?? "")
  const [isPaid, setIsPaid] = useState(leaveType?.isPaid ?? true)
  const [requiresBalance, setRequiresBalance] = useState(leaveType?.requiresBalance ?? true)
  const [requiresAttachment, setRequiresAttachment] = useState(leaveType?.requiresAttachment ?? false)
  const [minimumNoticeDays, setMinimumNoticeDays] = useState(String(leaveType?.minimumNoticeDays ?? 0))
  const [maximumDays, setMaximumDays] = useState(leaveType?.maximumDaysPerRequest?.toString() ?? "")
  const [defaultEligible, setDefaultEligible] = useState(leaveType?.defaultEligible ?? true)
  const [isActive, setIsActive] = useState(leaveType?.isActive ?? true)
  const [settings, setSettings] = useState({ ...defaultSettings, ...leaveType?.settings })
  const [overrides, setOverrides] = useState<Record<string, "default" | "eligible" | "ineligible">>(() =>
    Object.fromEntries((leaveType?.eligibility ?? []).map(item =>
      [item.employmentTypeId, item.isEligible ? "eligible" : "ineligible"])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    const notice = Number(minimumNoticeDays)
    if (!Number.isInteger(notice) || notice < 0 || notice > 365) {
      return setError("Minimum notice days must be a whole number between 0 and 365.")
    }
    let maximum: number | null = null
    if (maximumDays.trim() !== "") {
      maximum = Number(maximumDays)
      if (!Number.isFinite(maximum) || maximum <= 0 || maximum > 366) {
        return setError("Maximum days per request must be greater than zero and at most 366.")
      }
    }
    const payload: LeaveTypePayload = {
      code, name, description: description.trim() || null, isPaid, requiresBalance, requiresAttachment,
      minimumNoticeDays: notice, maximumDaysPerRequest: maximum, defaultEligible, isActive,
      eligibility: Object.entries(overrides)
        .filter(([, value]) => value !== "default")
        .map(([employmentTypeId, value]) => ({ employmentTypeId, isEligible: value === "eligible" })),
      rowVersion: leaveType?.rowVersion,
      settings: requiresBalance ? settings : { ...settings, creditMethod: 0, maximumCarryoverDays: null, creditExpirationDays: null },
    }
    setBusy(true)
    try {
      onSaved(await leaveApi.saveType(payload, leaveType?.id, companyId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the leave type.")
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title={leaveType ? "Edit leave type" : "New leave type"} size="lg"
    onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-5" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Code" htmlFor={prefix + "code"} required>
          <Input id={prefix + "code"} value={code} maxLength={30} disabled={busy} required
            onChange={event => setCode(event.target.value)} />
        </FormField>
        <FormField label="Name" htmlFor={prefix + "name"} required>
          <Input id={prefix + "name"} value={name} maxLength={100} disabled={busy} required
            onChange={event => setName(event.target.value)} />
        </FormField>
        <FormField label="Description" htmlFor={prefix + "description"} className="sm:col-span-2">
          <Input id={prefix + "description"} value={description} maxLength={500} disabled={busy}
            onChange={event => setDescription(event.target.value)} />
        </FormField>
        <FormField label="Minimum notice days" htmlFor={prefix + "notice"} required
          description="Calendar days of notice before the start date in the company time zone.">
          <Input id={prefix + "notice"} type="number" min={0} max={365} step={1} value={minimumNoticeDays}
            disabled={busy} required onChange={event => setMinimumNoticeDays(event.target.value)} />
        </FormField>
        <FormField label="Maximum days per request" htmlFor={prefix + "maximum"}
          description="Leave blank for no per-request limit.">
          <Input id={prefix + "maximum"} type="number" min={0.01} max={366} step={0.01} value={maximumDays}
            disabled={busy} onChange={event => setMaximumDays(event.target.value)} />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={isPaid} disabled={busy} onChange={event => setIsPaid(event.target.checked)} />
          <span>Paid leave</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={requiresBalance} disabled={busy}
            onChange={event => setRequiresBalance(event.target.checked)} />
          <span>Requires balance</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={requiresAttachment} disabled={busy}
            onChange={event => setRequiresAttachment(event.target.checked)} />
          <span>Requires attachment</span>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={isActive} disabled={busy} onChange={event => setIsActive(event.target.checked)} />
          <span>Active</span>
        </label>
      </div>

      <fieldset className="space-y-3 rounded-lg border border-border p-4" disabled={busy}>
        <legend className="px-1 text-sm font-medium">Filing rules</legend>
        <PolicyNumber label="Maximum advance filing days" value={settings.maximumAdvanceDays} min={0} max={366}
          onChange={maximumAdvanceDays => setSettings({ ...settings, maximumAdvanceDays })} />
        <div className="flex flex-wrap gap-4 text-sm">
          {([["allowFullDay", "Full day"], ["allowHalfDay", "Half day"], ["allowHourly", "Hourly"]] as const).map(([key, label]) =>
            <label key={key} className="flex items-center gap-2">
              <Checkbox checked={settings[key]} onChange={event => setSettings({ ...settings, [key]: event.target.checked })} />
              {label}
            </label>)}
        </div>
      </fieldset>
      {requiresBalance && <fieldset className="space-y-3 rounded-lg border border-border p-4" disabled={busy}>
        <legend className="px-1 text-sm font-medium">Credits</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Credit method">
            <Select value={settings.creditMethod}
            onChange={event => setSettings({ ...settings, creditMethod: Number(event.target.value) })}>
            <option value={0}>Manual</option><option value={1}>Monthly</option><option value={2}>Annual</option>
          </Select>
          </FormField>
          <PolicyNumber label="Annual entitlement (days)" min={0.01} max={366} step={0.01} required={settings.creditMethod !== 0}
            value={settings.annualEntitlementDays} onChange={annualEntitlementDays => setSettings({ ...settings, annualEntitlementDays })} />
          <PolicyNumber label="Credit expiration (days after allocation)" max={3660} value={settings.creditExpirationDays}
            onChange={creditExpirationDays => setSettings({ ...settings, creditExpirationDays })} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={settings.maximumCarryoverDays !== null}
            onChange={event => setSettings({ ...settings, maximumCarryoverDays: event.target.checked ? 1 : null })} />
          Enable carryover
        </label>
        {settings.maximumCarryoverDays !== null && <PolicyNumber label="Maximum carryover (days)"
          min={0.01} max={366} step={0.01} required value={settings.maximumCarryoverDays}
          onChange={value => setSettings({ ...settings, maximumCarryoverDays: value ?? 0 })} />}
      </fieldset>}

      <fieldset className="space-y-3 rounded-lg border border-border p-4">
        <legend className="px-1 text-sm font-medium">Eligibility</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <PolicyNumber label="Minimum tenure (months)" value={settings.minimumTenureMonths} min={0} max={600}
            onChange={value => setSettings({ ...settings, minimumTenureMonths: value ?? 0 })} />
          <FormField label="Job classification">
            <Select disabled={busy}
            value={settings.jobClassification ?? ""} onChange={event => setSettings({ ...settings, jobClassification: event.target.value || null })}>
            <option value="">All classifications</option>
            {[...new Set([...(options.jobClassifications ?? []), ...(settings.jobClassification ? [settings.jobClassification] : [])])]
              .map(classification => <option key={classification} value={classification}>{classification}</option>)}
          </Select>
          </FormField>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={defaultEligible} disabled={busy}
            onChange={event => setDefaultEligible(event.target.checked)} />
          <span>Eligible by default for employment types without an override</span>
        </label>
        {options.employmentTypes.length === 0
          ? <p className="text-sm text-muted-foreground">This company has no employment types to override.</p>
          : <div className="grid gap-3 sm:grid-cols-2">
            {options.employmentTypes.map(employmentType => <FormField key={employmentType.id}
              label={employmentType.name + " (" + employmentType.code + ")"}
              htmlFor={prefix + employmentType.id}>
              <Select id={prefix + employmentType.id} disabled={busy}
                value={overrides[employmentType.id] ?? "default"}
                onChange={event => setOverrides(current => ({
                  ...current, [employmentType.id]: event.target.value as "default" | "eligible" | "ineligible",
                }))}>
                <option value="default">Use default</option>
                <option value="eligible">Eligible</option>
                <option value="ineligible">Not eligible</option>
              </Select>
            </FormField>)}
          </div>}
      </fieldset>

      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : leaveType ? "Save leave type" : "Create leave type"}
        </Button>
      </DialogActions>
    </form>
  </Dialog>
}

export function LeavePreviewDialog({ leaveType, options, companyId, onClose }: {
  leaveType: LeaveType
  options: LeavePolicyOptions
  companyId: string
  onClose: () => void
}) {
  const prefix = useId()
  const [startDate, setStartDate] = useState(options.localToday)
  const [endDate, setEndDate] = useState(options.localToday)
  const [employmentTypeId, setEmploymentTypeId] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<LeavePreviewResult | null>(null)

  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setResult(null)
    setBusy(true)
    try {
      const input: LeavePreviewInput = {
        startDate, endDate, days: null, employmentTypeId: employmentTypeId || null,
      }
      setResult(await leaveApi.preview(leaveType.id, input, companyId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to preview the leave calculation.")
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title={"Preview " + leaveType.name} size="md" onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-5">
      <form className="grid gap-4 sm:grid-cols-3" onSubmit={preview}>
        <FormField label="Start date" htmlFor={prefix + "start"} required>
          <Input id={prefix + "start"} type="date" value={startDate} required disabled={busy}
            onChange={event => setStartDate(event.target.value)} />
        </FormField>
        <FormField label="End date" htmlFor={prefix + "end"} required>
          <Input id={prefix + "end"} type="date" value={endDate} required disabled={busy}
            onChange={event => setEndDate(event.target.value)} />
        </FormField>
        <FormField label="Employment type" htmlFor={prefix + "type"} className="sm:col-span-3">
          <SearchableSelect id={prefix + "type"} value={employmentTypeId} disabled={busy}
            onValueChange={nextValue => setEmploymentTypeId(nextValue)} placeholder="No eligibility check"
            options={options.employmentTypes.map(item =>
              ({ value: item.id, label: `${item.name} (${item.code})` }))} />
        </FormField>
        <div className="sm:col-span-3 sm:flex sm:justify-end">
          <Button type="submit" disabled={busy}>
            <Calculator aria-hidden="true" /> {busy ? "Calculating…" : "Calculate preview"}
          </Button>
        </div>
      </form>
      {error && <Alert variant="destructive">{error}</Alert>}
      {result && <section aria-label="Leave calculation preview" className="space-y-3 rounded-lg border border-border p-4 text-sm">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Total leave days</dt><dd className="text-lg font-semibold">{result.totalDays}</dd></div>
          <div><dt className="text-muted-foreground">Working days in range</dt><dd>{result.workingDaysInRange}</dd></div>
          <div><dt className="text-muted-foreground">Company local date</dt><dd>{result.localToday} ({result.timeZoneId})</dd></div>
          <div><dt className="text-muted-foreground">Earliest start date</dt><dd>{result.earliestStartDate}</dd></div>
          {result.isEligibleForEmploymentType !== null && <div>
            <dt className="text-muted-foreground">Eligibility</dt>
            <dd>{result.isEligibleForEmploymentType ? "Eligible" : "Not eligible"}</dd>
          </div>}
        </dl>
        {result.holidaysInRange.length > 0 && <p className="text-muted-foreground">
          Holidays excluded: {result.holidaysInRange.join(", ")}
        </p>}
        <div>
          <h3 className="text-base font-medium">Daily breakdown</h3>
          <ul className="mt-1 divide-y divide-border rounded-lg border border-border">
            {result.days.map(day => <li key={day.date} className="flex justify-between gap-3 px-3 py-2">
              <span>{day.date} · {day.portion === 2 ? "Half day" : "Full day"}</span>
              <span className="font-medium">{day.days} day{day.days === 1 ? "" : "s"}</span>
            </li>)}
          </ul>
        </div>
      </section>}
      <div className="flex justify-end">
        <Button type="button" variant="outline" onClick={onClose}>Close</Button>
      </div>
    </div>
  </Dialog>
}

function LeaveTypeDetailsDialog({ leaveType, options, canManage, busy, onEdit, onToggleStatus, onPreview, onClose }: {
  leaveType: LeaveType
  options: LeavePolicyOptions
  canManage: boolean
  busy: boolean
  onEdit: () => void
  onToggleStatus: () => void
  onPreview: () => void
  onClose: () => void
}) {
  return <Dialog title={leaveType.name} onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-5">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Code</dt><dd>{leaveType.code}</dd></div>
        <div><dt className="text-muted-foreground">Status</dt><dd><DirectoryState active={leaveType.isActive} /></dd></div>
        <div><dt className="text-muted-foreground">Paid</dt><dd>{leaveType.isPaid ? "Paid" : "Unpaid"}</dd></div>
        <div><dt className="text-muted-foreground">Balance</dt><dd>{leaveType.requiresBalance ? "Balance required" : "No balance required"}</dd></div>
        <div><dt className="text-muted-foreground">Attachment</dt><dd>{leaveType.requiresAttachment ? "Required" : "Not required"}</dd></div>
        <div><dt className="text-muted-foreground">Minimum notice</dt><dd>{leaveType.minimumNoticeDays} day(s)</dd></div>
        <div><dt className="text-muted-foreground">Maximum per request</dt><dd>{leaveType.maximumDaysPerRequest ?? "No limit"}</dd></div>
        <div className="sm:col-span-2"><dt className="text-muted-foreground">Eligibility</dt>
          <dd>{eligibilitySummary(leaveType, options)}</dd></div>
        {leaveType.description && <div className="sm:col-span-2">
          <dt className="text-muted-foreground">Description</dt><dd>{leaveType.description}</dd></div>}
      </dl>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={onPreview}>
          <Calculator aria-hidden="true" /> Preview calculation
        </Button>
        {canManage && <>
          <Button type="button" variant="outline" disabled={busy} onClick={onToggleStatus}>
            {leaveType.isActive ? <PowerOff aria-hidden="true" /> : <Power aria-hidden="true" />}
            {leaveType.isActive ? "Deactivate" : "Activate"}
          </Button>
          <Button type="button" disabled={busy} onClick={onEdit}>
            <Pencil aria-hidden="true" /> Edit
          </Button>
        </>}
      </div>
    </div>
  </Dialog>
}

function CompanyLeaveTypes({ companyId }: { companyId: string }) {
  const [search, setSearch] = useState("")
  const [notify, setNotify] = useState("")
  const [actionError, setActionError] = useState("")
  const [form, setForm] = useState<{ leaveType?: LeaveType } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const canManage = usePermission("leave.policies.manage")
  const client = useQueryClient()
  const companyName = useCompanies().data?.find(company => company.id === companyId)?.displayName
  const key = ["leave", companyId]
  const list = useQuery({ queryKey: [...key, "types"], queryFn: ({ signal }) => leaveApi.types(signal, companyId), retry: false })
  const options = useQuery({ queryKey: [...key, "options"], queryFn: ({ signal }) => leaveApi.options(signal, companyId), retry: false })
  const term = search.trim().toLowerCase()
  const types = list.data ?? []
  const rows = types.filter(type => [type.code, type.name, type.description ?? ""]
    .some(value => value.toLowerCase().includes(term)))
  const selected = viewId ? types.find(type => type.id === viewId) : undefined
  const previewType = previewId ? types.find(type => type.id === previewId) : undefined

  function reload() { void client.invalidateQueries({ queryKey: key }) }
  function flash(message: string) { setActionError(""); setNotify(message) }

  async function toggleStatus(type: LeaveType) {
    setBusy(true)
    setActionError("")
    setNotify("")
    try {
      const updated = await leaveApi.setTypeStatus(type.id, !type.isActive, type.rowVersion, companyId)
      flash(`Leave type "${updated.name}" ${updated.isActive ? "activated" : "deactivated"}.`)
      reload()
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Unable to update the leave type.")
    } finally {
      setBusy(false)
    }
  }

  return <div className="space-y-6">
    <PageHeader title={title} description={companyName
      ? "Configure leave policies, eligibility and request rules for " + companyName + "."
      : "Configure company leave policies and eligibility."} actions={canManage && <Button type="button"
        disabled={!options.data} onClick={() => setForm({})}>
      <Plus aria-hidden="true" /> New leave type
    </Button>} />
    {notify && <Alert variant="success" role="status">{notify}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    <DirectorySurface title="Leave policies" summary={list.data ? rows.length + " leave types" : undefined}
      toolbar={<SearchInput label="Search leave types" value={search} onChange={setSearch} />}>
      {list.isPending ? <LoadingState rows={3} className="p-5">Loading leave types…</LoadingState>
        : list.error ? <div className="p-5"><Alert variant="destructive">
          {list.error instanceof HttpError && list.error.status === 403
            ? "You do not have leave policy access in this company." : list.error.message}
        </Alert></div>
        : rows.length ? <DirectoryRows label="Leave types" rows={rows} columns={[
          { key: "name", label: "Leave type", primary: true, cell: type => <div>
            <span className="font-medium">{type.name}</span>
            <p className="text-xs text-muted-foreground">{type.code}{type.description ? " · " + type.description : ""}</p>
          </div> },
          { key: "paid", label: "Paid", width: "6rem", cell: type => type.isPaid ? "Paid" : "Unpaid" },
          { key: "rules", label: "Rules", width: "12rem", cell: type => <div className="text-xs">
            <p>{type.requiresBalance ? "Balance tracked" : "No balance"}</p>
            <p className="text-muted-foreground">
              {type.minimumNoticeDays} day notice · {type.maximumDaysPerRequest ? "max " + type.maximumDaysPerRequest + " days" : "no max"}
              {type.requiresAttachment ? " · attachment" : ""}
            </p>
          </div> },
          { key: "status", label: "State", width: "6rem", cell: type => <DirectoryState active={type.isActive} /> },
          { key: "actions", label: "Actions", actions: true, width: "5rem", cell: type =>
            <DirectoryActions label={type.name} onView={() => { setNotify(""); setActionError(""); setViewId(type.id) }}
              actions={[
                { label: "Preview calculation", ariaLabel: "Preview " + type.name, icon: <Calculator />,
                  onClick: () => { setNotify(""); setActionError(""); setPreviewId(type.id) } },
                ...(canManage ? [{ label: "Edit leave type", ariaLabel: "Edit " + type.name, icon: <Pencil />,
                  onClick: () => { setNotify(""); setActionError(""); setViewId(null); setForm({ leaveType: type }) } }] : []),
              ]} /> },
        ]} /> : <EmptyState icon={<CalendarDays />} title={search ? "No matching leave types" : "No leave types"}
          description={search ? "Try adjusting your search." : "Create a leave type to define eligibility and request rules."} />}
    </DirectorySurface>
    {form && options.data && <LeaveTypeFormDialog key={form.leaveType?.id ?? "new"} leaveType={form.leaveType}
      options={options.data} companyId={companyId} onClose={() => setForm(null)} onSaved={saved => {
        flash(`Leave type "${saved.name}" saved.`)
        reload()
        setForm(null)
        setViewId(saved.id)
      }} />}
    {selected && options.data && <LeaveTypeDetailsDialog key={selected.id + selected.rowVersion} leaveType={selected}
      options={options.data} canManage={canManage} busy={busy}
      onEdit={() => { setViewId(null); setForm({ leaveType: selected }) }}
      onToggleStatus={() => void toggleStatus(selected)}
      onPreview={() => { setViewId(null); setPreviewId(selected.id) }}
      onClose={() => setViewId(null)} />}
    {previewType && options.data && <LeavePreviewDialog key={previewType.id} leaveType={previewType}
      options={options.data} companyId={companyId} onClose={() => setPreviewId(null)} />}
  </div>
}

export default function LeaveTypesPage() {
  const companies = useCompanyIds()
  const writeCompany = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const companyId = companies.length === 1 ? companies[0] : writeCompany
  if (companyId && companies.includes(companyId)) return <CompanyLeaveTypes key={generation} companyId={companyId} />
  return <div className="space-y-6">
    <PageHeader title={title} />
    <Alert>Select a company in the company selector to view or manage its leave policies.</Alert>
  </div>
}
