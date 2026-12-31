import { DialogActions } from "@/components/ui/dialog-actions"
import { useId, useRef, useState, type FormEvent } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import {
  completionRules, coverageModes, modes, workflowsApi,
  type DirectoryOption, type WorkflowDetails, type WorkflowLevel, type WorkflowOptions, type WorkflowPayload,
} from "./workflows-api"

type EditableLevel = Omit<WorkflowLevel, "levelNumber"> & { key: number }

function newLevel(key: number): EditableLevel {
  return { key, name: "", completionRule: 1, allowSelfApproval: false, approverEmployeeIds: [] }
}

function DirectoryPicker({ label, options, selected, onChange }: {
  label: string
  options: DirectoryOption[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const [search, setSearch] = useState("")
  const filter = search.trim().toLocaleLowerCase()
  const knownIds = new Set(options.map(option => option.id))
  const available = options.filter(option => (option.name + " " + option.code).toLocaleLowerCase().includes(filter))
  const unavailable = selected.filter(id => !knownIds.has(id))

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id])
  }

  return <fieldset className="space-y-2">
    <legend className="text-sm font-medium">{label} ({selected.length} selected)</legend>
    <SearchInput label={"Search " + label.toLowerCase()} value={search} onChange={setSearch} />
    {available.length ? <div className="max-h-36 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
      {available.map(option => <label key={option.id} className="flex items-center gap-2 text-sm">
        <Checkbox checked={selected.includes(option.id)} onChange={() => toggle(option.id)} />
        <span>{option.name} <span className="text-muted-foreground">({option.code})</span></span>
      </label>)}
    </div> : <p className="text-sm text-muted-foreground">No matching options.</p>}
    {unavailable.map(id => <div key={id} className="flex flex-wrap items-center gap-2 text-sm">
      <span>Unavailable selection {id}</span>
      <Button type="button" size="sm" variant="outline" onClick={() => toggle(id)}>Remove</Button>
    </div>)}
  </fieldset>
}

export default function WorkflowForm({ details, options, companyId, onClose, onSaved }: {
  details?: WorkflowDetails
  options: WorkflowOptions
  companyId: string
  onClose: () => void
  onSaved: (details: WorkflowDetails) => void
}) {
  const prefix = useId()
  const initial = details?.workflow
  const [draft, setDraft] = useState<Omit<WorkflowPayload, "levels">>({
    applicationTypeCode: initial?.applicationTypeCode ?? "",
    code: initial?.code ?? "",
    name: initial?.name ?? "",
    approvalMode: initial?.approvalMode ?? 1,
    coverageMode: initial?.coverageMode ?? 3,
    maximumLevels: details?.maximumLevels ?? 3,
    coverageIds: details?.coverageIds ?? [],
    effectiveFrom: initial?.effectiveFrom ?? options.businessDate,
    effectiveTo: initial?.effectiveTo ?? null,
    rowVersion: details?.rowVersion,
  })
  const [levels, setLevels] = useState<EditableLevel[]>(() =>
    details ? details.levels.map(level => ({ ...level, key: level.levelNumber })) : [newLevel(1)])
  const nextKey = useRef(levels.length + 1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const selectedType = options.applicationTypes.find(type => type.code === draft.applicationTypeCode)

  function field<K extends keyof typeof draft>(name: K, value: (typeof draft)[K]) {
    setDraft(current => ({ ...current, [name]: value }))
  }

  function updateLevel(key: number, values: Partial<EditableLevel>) {
    setLevels(current => current.map(level => level.key === key ? { ...level, ...values } : level))
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    if (levels.length > draft.maximumLevels) return setError("The number of configured levels exceeds the maximum.")
    if (levels.some(level => level.approverEmployeeIds.length === 0)) return setError("Select at least one approver per level.")
    if (draft.coverageMode !== 3 && draft.coverageIds.length === 0) return setError("Select at least one coverage entry.")
    setBusy(true)
    try {
      const payload: WorkflowPayload = {
        ...draft,
        levels: levels.map((level, index) => ({
          levelNumber: index + 1, name: level.name, completionRule: level.completionRule,
          allowSelfApproval: level.allowSelfApproval, approverEmployeeIds: level.approverEmployeeIds,
        })),
      }
      onSaved(await workflowsApi.save(payload, initial?.id, companyId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the workflow.")
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title={details ? "Edit workflow" : "New workflow"} size="xl" onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-5" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Application type" htmlFor={prefix + "type"} required
          description={selectedType && !selectedType.isConsumerAvailable ? "Application submission is planned for a later phase." : undefined}>
          <Select id={prefix + "type"} value={draft.applicationTypeCode} disabled={!!details || busy} required
            onChange={event => field("applicationTypeCode", event.target.value)}>
            <option value="">Choose application type</option>
            {options.applicationTypes.map(type => <option key={type.code} value={type.code} disabled={!type.isEnabled}>
              {type.isConsumerAvailable ? type.name : type.name + " (future integration)"}
            </option>)}
          </Select>
        </FormField>
        <FormField label="Workflow code" htmlFor={prefix + "code"} required>
          <Input id={prefix + "code"} required maxLength={50} value={draft.code} disabled={!!details || busy}
            onChange={event => field("code", event.target.value)} />
        </FormField>
        <FormField label="Workflow name" htmlFor={prefix + "name"} required>
          <Input id={prefix + "name"} required maxLength={150} value={draft.name} disabled={busy}
            onChange={event => field("name", event.target.value)} />
        </FormField>
        <FormField label="Status" htmlFor={prefix + "status"} description="Activation is managed from workflow details.">
          <Input id={prefix + "status"} readOnly value={initial?.isActive ? "Active" : "Inactive"} />
        </FormField>
        <FormField label="Approval mode" htmlFor={prefix + "mode"}>
          <Select id={prefix + "mode"} value={draft.approvalMode} disabled={busy}
            onChange={event => field("approvalMode", Number(event.target.value) as WorkflowPayload["approvalMode"])}>
            {Object.entries(modes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
        <FormField label="Maximum levels" htmlFor={prefix + "maximum"} required>
          <Input id={prefix + "maximum"} type="number" min={1} max={2147483647} step={1} required value={draft.maximumLevels || ""}
            disabled={busy} onChange={event => field("maximumLevels", Number(event.target.value))} />
        </FormField>
        <FormField label="Effective from" htmlFor={prefix + "start"} required>
          <Input id={prefix + "start"} type="date" required value={draft.effectiveFrom} disabled={busy}
            onChange={event => field("effectiveFrom", event.target.value)} />
        </FormField>
        <FormField label="Effective through" htmlFor={prefix + "end"}>
          <Input id={prefix + "end"} type="date" min={draft.effectiveFrom} value={draft.effectiveTo ?? ""} disabled={busy}
            onChange={event => field("effectiveTo", event.target.value || null)} />
        </FormField>
      </div>
      <section aria-label="Coverage" className="space-y-3 rounded-lg border border-border p-4">
        <FormField label="Coverage" htmlFor={prefix + "coverage"}>
          <Select id={prefix + "coverage"} value={draft.coverageMode} disabled={busy} onChange={event => {
            setDraft(current => ({ ...current, coverageMode: Number(event.target.value) as WorkflowPayload["coverageMode"], coverageIds: [] }))
          }}>
            {Object.entries(coverageModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
        {draft.coverageMode !== 3 && <DirectoryPicker key={draft.coverageMode}
          label={draft.coverageMode === 1 ? "Covered employees" : "Covered departments"}
          options={draft.coverageMode === 1 ? options.employees : options.departments}
          selected={draft.coverageIds} onChange={ids => field("coverageIds", ids)} />}
      </section>
      <section aria-label="Approval levels" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold">Approval levels</h3>
          <Button type="button" variant="outline" size="sm" disabled={busy || levels.length >= draft.maximumLevels}
            onClick={() => { const key = nextKey.current++; setLevels(current => [...current, newLevel(key)]) }}>
            <Plus aria-hidden="true" /> Add level
          </Button>
        </div>
        {levels.map((level, index) => {
          const id = prefix + level.key
          return <fieldset key={level.key} className="space-y-3 rounded-lg border border-border p-4" disabled={busy}>
            <legend className="px-1 text-sm font-medium">Level {index + 1}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Level name" htmlFor={id + "name"} required>
                <Input id={id + "name"} required maxLength={150} value={level.name}
                  onChange={event => updateLevel(level.key, { name: event.target.value })} />
              </FormField>
              <FormField label="Completion rule" htmlFor={id + "rule"}>
                <Select id={id + "rule"} value={level.completionRule}
                  onChange={event => updateLevel(level.key, { completionRule: Number(event.target.value) as WorkflowLevel["completionRule"] })}>
                  {Object.entries(completionRules).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </Select>
              </FormField>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={level.allowSelfApproval}
                onChange={event => updateLevel(level.key, { allowSelfApproval: event.target.checked })} /> Allow self-approval
            </label>
            <DirectoryPicker label={"Level " + (index + 1) + " approvers"} options={options.employees}
              selected={level.approverEmployeeIds} onChange={ids => updateLevel(level.key, { approverEmployeeIds: ids })} />
            {levels.length > 1 && <Button type="button" size="sm" variant="ghost" aria-label={"Remove level " + (index + 1)}
              onClick={() => setLevels(current => current.filter(item => item.key !== level.key))}>
              <Trash2 aria-hidden="true" /> Remove level
            </Button>}
          </fieldset>
        })}
      </section>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : details ? "Save revision" : "Create draft"}</Button>
      </DialogActions>
    </form>
  </Dialog>
}
