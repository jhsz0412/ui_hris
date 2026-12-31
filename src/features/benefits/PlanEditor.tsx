import { FormField } from "@/components/ui/form-field"
import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import {
  ADMINISTRATION_METHODS,
  CONTRIBUTION_TYPES,
  PROVIDER_KINDS,
  type BenefitChoice,
  type BenefitDirectoryOptions,
  type BenefitEligibilityRules,
  type BenefitPlan,
  type BenefitPlanDefinition,
  type BenefitPlanOptions,
  type BenefitProvider,
} from "./benefits-api"

const today = () => new Date().toISOString().slice(0, 10)

function emptyEligibility(): BenefitEligibilityRules {
  return {
    departmentIds: [],
    positionIds: [],
    employmentTypeIds: [],
    employmentStatusIds: [],
    minimumTenureDays: 0,
    requiresRegularization: false,
    waitingPeriodDays: 0,
  }
}

function emptyPlanDefinition(): BenefitPlanDefinition {
  return {
    name: "",
    description: "",
    categoryId: "",
    benefitTypeId: "",
    providerId: null,
    effectiveFrom: today(),
    effectiveTo: null,
    coverageAmount: 0,
    coveragePercentage: null,
    employeeContribution: { type: 0, value: 0 },
    employerContribution: { type: 0, value: 0 },
    allowsDependents: false,
    maxDependents: null,
    requiresApproval: false,
    policyReference: "",
    notes: "",
    eligibility: emptyEligibility(),
  }
}

function EligibilitySummary({ eligibility }: { eligibility?: BenefitEligibilityRules | null }) {
  const rules = eligibility ?? emptyEligibility()
  const restrictions = [
    rules.departmentIds.length ? `${rules.departmentIds.length} department(s)` : null,
    rules.positionIds.length ? `${rules.positionIds.length} position(s)` : null,
    rules.employmentTypeIds.length ? `${rules.employmentTypeIds.length} employment type(s)` : null,
    rules.employmentStatusIds.length ? `${rules.employmentStatusIds.length} employment status(es)` : null,
  ].filter(Boolean)
  return <div className="rounded-lg border border-border bg-muted/20 p-3 text-sm">
    <p className="font-medium">Eligibility</p>
    <p>{restrictions.length ? "Restricted to " + restrictions.join(", ") : "Open to all active employments"}</p>
    <p>Minimum tenure {rules.minimumTenureDays} day(s) · Regularization {rules.requiresRegularization ? "required" : "not required"} · Waiting period {rules.waitingPeriodDays} day(s)</p>
  </div>
}

function EligibilityChoiceGroup({ title, choices, selected, change }: {
  title: string
  choices: BenefitChoice[]
  selected: string[]
  change: (selected: string[]) => void
}) {
  return <fieldset className="space-y-2 rounded-lg border border-border p-3">
    <legend className="px-1 text-sm font-medium">{title}</legend>
    {choices.length ? <div className="grid max-h-36 gap-2 overflow-y-auto sm:grid-cols-2">
      {choices.map(choice => <label key={choice.id} className="flex items-center gap-2 text-sm">
        <Checkbox checked={selected.includes(choice.id)} onChange={event => change(event.target.checked
          ? [...selected, choice.id] : selected.filter(id => id !== choice.id))} />
        {choice.name}
      </label>)}
    </div> : <p className="text-sm text-muted-foreground">No options available.</p>}
  </fieldset>
}

function ChoiceField({ label, value, choices, required, placeholder = "Select…", change }: {
  label: string
  value: string | null
  choices: { id: string; name: string }[]
  required?: boolean
  placeholder?: string
  change: (value: string) => void
}) {
  return <FormField label={label}>
    <Select value={value ?? ""} required={required} onChange={event => change(event.target.value)}>
      <option value="">{placeholder}</option>
      {choices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </Select>
  </FormField>
}

function ContributionFields({ label, rule, change }: {
  label: string
  rule: BenefitPlanDefinition["employeeContribution"]
  change: (rule: BenefitPlanDefinition["employeeContribution"]) => void
}) {
  return <>
    <FormField label={<>{label} contribution type</>}>
      <Select value={rule.type} onChange={event => {
        const type = Number(event.target.value)
        change({ type, value: type === 0 ? 0 : rule.value || (type === 1 ? 0 : 0) })
      }}>
        {Object.entries(CONTRIBUTION_TYPES).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </Select>
    </FormField>
    <FormField label={<>{label} contribution value</>}>
      <Input type="number" disabled={rule.type === 0} required={rule.type !== 0}
        min="0.01" max={rule.type === 2 ? "100" : undefined} step="0.01"
        value={rule.type === 0 ? 0 : rule.value || ""}
        onChange={event => change({ ...rule, value: Number(event.target.value) })} />
    </FormField>
  </>
}

function PlanSummary({ definition, category, type, provider }: {
  definition: BenefitPlanDefinition
  category?: string
  type?: string
  provider?: string | null
}) {
  return <div className="space-y-2 text-sm">
    {definition.description && <p>{definition.description}</p>}
    <p>{category ?? "Category"} · {type ?? "Benefit type"}{provider ? " · " + provider : ""}</p>
    <p>Effective {definition.effectiveFrom} to {definition.effectiveTo ?? "open"}</p>
    <p>Coverage {definition.coverageAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
      {definition.coveragePercentage != null ? " · " + definition.coveragePercentage + "%" : ""}</p>
    <p>Employee contribution {CONTRIBUTION_TYPES[definition.employeeContribution.type]?.toLowerCase()}
      {definition.employeeContribution.type !== 0 ? " · " + definition.employeeContribution.value : ""}</p>
    <p>Employer contribution {CONTRIBUTION_TYPES[definition.employerContribution.type]?.toLowerCase()}
      {definition.employerContribution.type !== 0 ? " · " + definition.employerContribution.value : ""}</p>
    <p>Dependents {definition.allowsDependents
      ? "allowed" + (definition.maxDependents ? " · up to " + definition.maxDependents : "")
      : "not allowed"} · Approval {definition.requiresApproval ? "required" : "not required"}</p>
    {definition.policyReference && <p>Policy reference {definition.policyReference}</p>}
    {definition.notes && <p className="text-muted-foreground">{definition.notes}</p>}
    <EligibilitySummary eligibility={definition.eligibility} />
  </div>
}

export function PlanEditor({ plan, options, directory, save, readOnly }: {
  plan?: BenefitPlan
  options: BenefitPlanOptions
  directory?: BenefitDirectoryOptions
  save?: (code: string, definition: BenefitPlanDefinition) => Promise<void>
  readOnly?: boolean
}) {
  const [code, setCode] = useState(plan?.code ?? "")
  const [draft, setDraft] = useState<BenefitPlanDefinition>(() => {
    const source = plan?.definition ?? emptyPlanDefinition()
    return { ...source, eligibility: source.eligibility ?? emptyEligibility() }
  })
  const mutation = useMutation({ mutationFn: () => save!(code, {
    ...draft, allowedDependentRelationships: draft.allowsDependents
      ? draft.allowedDependentRelationships?.map(value => value.trim()).filter(Boolean) : null,
  }) })
  const update = (changes: Partial<BenefitPlanDefinition>) => setDraft(current => ({ ...current, ...changes }))
  const eligibility = draft.eligibility ?? emptyEligibility()
  const rules = draft.requestRules ?? {
    submissionDeadlineDays: null, requiresEvidence: false, requiresEntitlement: false, requiresCoverage: true,
  }
  const updateEligibility = (changes: Partial<BenefitEligibilityRules>) =>
    update({ eligibility: { ...eligibility, ...changes } })
  const category = options.categories.find(item => item.id === draft.categoryId)
  const type = options.types.find(item => item.id === draft.benefitTypeId)
  const provider = options.providers.find(item => item.id === draft.providerId)

  if (readOnly) return <PlanSummary definition={draft} category={category?.name} type={type?.name} provider={provider?.name} />

  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {plan?.publishedRevision ? <Alert>Saving creates a draft. Published revisions stay available in history.</Alert> : null}
    <fieldset disabled={mutation.isPending} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Plan name">
          <Input required maxLength={150} value={draft.name}
          onChange={e => update({ name: e.target.value })} />
        </FormField>
        <FormField label="Plan code">
          <Input required disabled={!!plan} maxLength={40} pattern="[A-Za-z0-9\-]+"
          value={code} onChange={e => setCode(e.target.value)} />
        </FormField>
        <ChoiceField label="Benefit category" required choices={options.categories.filter(item => item.isActive || item.id === draft.categoryId)}
          value={draft.categoryId} change={categoryId => update({ categoryId })} />
        <ChoiceField label="Benefit type" required choices={options.types.filter(item => item.isActive || item.id === draft.benefitTypeId)}
          value={draft.benefitTypeId} change={benefitTypeId => update({ benefitTypeId })} />
        <ChoiceField label="Provider" choices={options.providers.filter(item => item.isActive || item.id === draft.providerId)}
          value={draft.providerId} placeholder="None" change={id => update({ providerId: id || null })} />
        <FormField label="Policy reference">
          <Input maxLength={150} value={draft.policyReference ?? ""}
          onChange={e => update({ policyReference: e.target.value })} />
        </FormField>
        <FormField label="Effective from">
          <Input required type="date" value={draft.effectiveFrom}
          onChange={e => update({ effectiveFrom: e.target.value })} />
        </FormField>
        <FormField label="Effective to">
          <Input type="date" value={draft.effectiveTo ?? ""}
          onChange={e => update({ effectiveTo: e.target.value || null })} />
        </FormField>
        <FormField label="Currency">
          <Input required pattern="[A-Z]{3}" maxLength={3} value={draft.currency ?? "PHP"}
            onChange={e => update({ currency: e.target.value.toUpperCase() })} />
        </FormField>
        <FormField label="Renewal frequency">
          <Select value={draft.renewalFrequency ?? 0} onChange={e => update({ renewalFrequency: Number(e.target.value) })}>
            <option value="0">None</option><option value="1">Monthly</option><option value="2">Quarterly</option>
            <option value="3">Semiannual</option><option value="4">Annual</option>
          </Select>
        </FormField>
        <FormField label="Coverage amount">
          <Input required type="number" min="0" step="0.01"
          value={draft.coverageAmount} onChange={e => update({ coverageAmount: Number(e.target.value) })} />
        </FormField>
        <FormField label="Coverage percentage (optional)">
          <Input type="number" min="0.01" max="100" step="0.01"
          value={draft.coveragePercentage ?? ""} onChange={e => update({ coveragePercentage: e.target.value === "" ? null : Number(e.target.value) })} />
        </FormField>
        <ContributionFields label="Employee" rule={draft.employeeContribution}
          change={employeeContribution => update({ employeeContribution })} />
        <ContributionFields label="Employer" rule={draft.employerContribution}
          change={employerContribution => update({ employerContribution })} />
        <FormField label="Maximum dependents">
          <Input type="number" min="1" max="20" step="1"
          disabled={!draft.allowsDependents} value={draft.maxDependents ?? ""}
          onChange={e => update({ maxDependents: e.target.value === "" ? null : Number(e.target.value) })} />
        </FormField>
        {draft.allowsDependents && <FormField label="Allowed dependent relationships">
          <Input placeholder="Spouse, Child" value={draft.allowedDependentRelationships?.join(",") ?? ""}
            onChange={e => update({ allowedDependentRelationships: e.target.value.split(",") })} />
        </FormField>}
        <FormField className="sm:col-span-2" label="Description">
          <Input maxLength={2000} value={draft.description ?? ""}
          onChange={e => update({ description: e.target.value })} />
        </FormField>
        <FormField className="sm:col-span-2" label="Notes">
          <Input maxLength={2000} value={draft.notes ?? ""}
          onChange={e => update({ notes: e.target.value })} />
        </FormField>
      </div>
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2"><Checkbox checked={draft.allowsDependents}
          onChange={e => update({ allowsDependents: e.target.checked, maxDependents: e.target.checked ? draft.maxDependents : null })} />Allow dependent coverage</label>
        <label className="flex items-center gap-2"><Checkbox checked={draft.requiresApproval}
          onChange={e => update({ requiresApproval: e.target.checked })} />Require Centralized Approvals</label>
        <label className="flex items-center gap-2"><Checkbox checked={draft.allowsContinuation ?? false}
          onChange={e => update({ allowsContinuation: e.target.checked })} />Allow coverage continuation after separation</label>
        <label className="flex items-center gap-2"><Checkbox checked={draft.allowsPerformanceReference ?? false}
          onChange={e => update({ allowsPerformanceReference: e.target.checked })} />Allow finalized performance references in reviews</label>
        <label className="flex items-center gap-2"><Checkbox checked={draft.allowsConcurrentCoverage ?? false}
          onChange={e => update({ allowsConcurrentCoverage: e.target.checked })} />Allow overlapping plans in this category</label>
        <fieldset className="grid gap-2 rounded-lg border border-border p-3 sm:col-span-2">
          <legend className="px-1 font-medium">Request and claim rules</legend>
          <FormField label="Submission deadline in days after occurrence">
            <Input type="number" min="0" max="3650" placeholder="No deadline" value={rules.submissionDeadlineDays ?? ""}
              onChange={e => update({ requestRules: { ...rules, submissionDeadlineDays: e.target.value === "" ? null : Number(e.target.value) } })} />
          </FormField>
          <label className="flex items-center gap-2"><Checkbox checked={rules.requiresEvidence}
            onChange={e => update({ requestRules: { ...rules, requiresEvidence: e.target.checked } })} />Require supporting evidence</label>
          <label className="flex items-center gap-2"><Checkbox checked={rules.requiresEntitlement}
            onChange={e => update({ requestRules: { ...rules, requiresEntitlement: e.target.checked } })} />Require an entitlement for claims</label>
          <label className="flex items-center gap-2"><Checkbox checked={rules.requiresCoverage}
            onChange={e => update({ requestRules: { ...rules, requiresCoverage: e.target.checked } })} />Require coverage for claims</label>
        </fieldset>
      </div>
      <section className="space-y-3 rounded-xl border border-border p-4">
        <div>
          <h3 className="text-base font-medium">Eligibility criteria</h3>
          <p className="text-sm text-muted-foreground">Leave a list empty to allow all values. Waiting period applies after the latest eligibility date.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <EligibilityChoiceGroup title="Departments" choices={directory?.departments ?? []}
            selected={eligibility.departmentIds}
            change={departmentIds => updateEligibility({ departmentIds })} />
          <EligibilityChoiceGroup title="Positions" choices={directory?.positions ?? []}
            selected={eligibility.positionIds}
            change={positionIds => updateEligibility({ positionIds })} />
          <EligibilityChoiceGroup title="Employment types" choices={directory?.employmentTypes ?? []}
            selected={eligibility.employmentTypeIds}
            change={employmentTypeIds => updateEligibility({ employmentTypeIds })} />
          <EligibilityChoiceGroup title="Employment statuses" choices={directory?.employmentStatuses ?? []}
            selected={eligibility.employmentStatusIds}
            change={employmentStatusIds => updateEligibility({ employmentStatusIds })} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Minimum tenure (days)">
            <Input type="number" min="0" max="36500" step="1" value={eligibility.minimumTenureDays}
              onChange={e => updateEligibility({ minimumTenureDays: Number(e.target.value) })} />
          </FormField>
          <FormField label="Waiting period (days)">
            <Input type="number" min="0" max="365" step="1" value={eligibility.waitingPeriodDays}
              onChange={e => updateEligibility({ waitingPeriodDays: Number(e.target.value) })} />
          </FormField>
        </div>
        <label className="flex items-center gap-2"><Checkbox checked={eligibility.requiresRegularization}
          onChange={e => updateEligibility({ requiresRegularization: e.target.checked })} />Require regularization</label>
      </section>
      <Button type="submit" disabled={mutation.isPending}>Save draft</Button>
    </fieldset>
  </form>
}

export function RevisionSummary({ revision, options }: {
  revision: { definition: BenefitPlanDefinition; categoryName: string; benefitTypeName: string;
    administrationMethod: number; providerName: string | null }
  options?: BenefitPlanOptions
}) {
  const category = options?.categories.find(item => item.id === revision.definition.categoryId)?.name ?? revision.categoryName
  const type = options?.types.find(item => item.id === revision.definition.benefitTypeId)?.name ?? revision.benefitTypeName
  return <>
    <p className="mt-2 font-medium">{revision.definition.name}</p>
    <p className="my-2">{category} · {type} ({ADMINISTRATION_METHODS[revision.administrationMethod]})
      {revision.providerName ? " · " + revision.providerName : ""}</p>
    <PlanSummary definition={revision.definition} category={category} type={type} provider={revision.providerName} />
  </>
}

export function ProviderSummary({ provider }: { provider: BenefitProvider }) {
  return <div className="space-y-1 text-sm">
    <p>{PROVIDER_KINDS[provider.kind]} · {provider.isActive ? "Active" : "Inactive"}</p>
    {provider.contactPerson && <p>Contact {provider.contactPerson}</p>}
    {provider.email && <p>{provider.email}</p>}
    {provider.phone && <p>{provider.phone}</p>}
    {provider.address && <p>{provider.address}</p>}
    {provider.notes && <p className="text-muted-foreground">{provider.notes}</p>}
  </div>
}
