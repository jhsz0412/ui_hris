import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useState, type FormEvent } from "react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { completionRules, modes, workflowsApi, type RoutePreview, type WorkflowOptions } from "./workflows-api"

export default function RoutePreviewDialog({ options, companyId, onClose }: { options: WorkflowOptions; companyId: string; onClose: () => void }) {
  const prefix = useId()
  const [type, setType] = useState("")
  const [applicant, setApplicant] = useState("")
  const [search, setSearch] = useState("")
  const [date, setDate] = useState(options.businessDate)
  const [result, setResult] = useState<RoutePreview>()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const visibleEmployees = options.employees.filter(employee => employee.id === applicant ||
    (employee.name + " " + employee.code).toLowerCase().includes(search.trim().toLowerCase()))

  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResult(undefined)
    setError("")
    setBusy(true)
    try {
      setResult(await workflowsApi.preview(type, applicant, date, companyId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to preview the route.")
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title="Preview approval route" onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={preview} className="space-y-4">
      <fieldset className="space-y-3" disabled={busy}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Application type" htmlFor={prefix + "type"} required>
            <Select id={prefix + "type"} value={type} required onChange={event => {
              setType(event.target.value)
              setResult(undefined)
            }}>
              <option value="">Choose application type</option>
              {options.applicationTypes.filter(option => option.isEnabled).map(option =>
                <option key={option.code} value={option.code}>{option.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Business date" htmlFor={prefix + "date"}
            description="Defaults to today in the company time zone.">
            <Input id={prefix + "date"} type="date" value={date} onChange={event => {
              setDate(event.target.value)
              setResult(undefined)
            }} />
          </FormField>
        </div>
        <SearchInput label="Search applicants" value={search} onChange={setSearch} />
        <FormField label="Applicant" htmlFor={prefix + "applicant"} required>
          <SearchableSelect id={prefix + "applicant"} value={applicant} required
            onValueChange={nextValue => {
            setApplicant(nextValue)
            setResult(undefined)
          }}
            placeholder="Choose employee"
            options={visibleEmployees.map(employee => ({ value: employee.id, label: `${employee.name} (${employee.code})` }))} />
        </FormField>
      </fieldset>
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>{busy ? "Resolving…" : "Preview route"}</Button>
      </div>
      {error && <Alert variant="destructive">{error}</Alert>}
    </form>
    {result && <section aria-label="Resolved workflow" aria-live="polite" className="mt-5 rounded-lg border border-border p-4">
      <h3 className="text-base font-semibold">{result.workflow.name}</h3>
      <p className="text-sm text-muted-foreground">{result.workflow.code} · Version {result.workflow.version} · {modes[result.workflow.approvalMode]}</p>
      <p className="mt-1 text-sm">{result.applicant.name} · {result.businessDate}</p>
      <ol className="mt-4 space-y-3">
        {result.levels.map(level => <li key={level.levelNumber} className="border-t border-border pt-3 text-sm">
          <p className="font-medium">Level {level.levelNumber} · {level.name}</p>
          <p className="text-muted-foreground">{completionRules[level.completionRule]}</p>
          <ul className="mt-1 list-inside list-disc">
            {level.approvers.map(approver => <li key={approver.id}>{approver.name} ({approver.code})</li>)}
          </ul>
        </li>)}
      </ol>
    </section>}
  </Dialog>
}
