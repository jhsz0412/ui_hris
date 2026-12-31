import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { plansApi as api, type Objective, type PlanDefinition, type PlanDetail, type PlanInput } from "./plans-api"

const newObjective = (): Objective => ({ area: "", concern: "", measure: "", expectedOutcome: "", support: "" })
const fields = [
  { key: "area", label: "Improvement area", limit: 150 },
  { key: "concern", label: "Documented concern", limit: 2000 },
  { key: "measure", label: "Measurable objective", limit: 2000 },
  { key: "expectedOutcome", label: "Expected outcome", limit: 2000 },
  { key: "support", label: "Support and development actions", limit: 2000 },
] as const

export function ImprovementPlanEditor({ company, current, save }: {
  company: string; current?: PlanDetail; save: (input: PlanInput) => Promise<void>
}) {
  const [creationKey] = useState(() => crypto.randomUUID())
  const [employeeId, setEmployee] = useState(current?.plan.employeeId ?? "")
  const [supervisorEmployeeId, setSupervisor] = useState(current?.plan.supervisorEmployeeId ?? "")
  const [result, setResult] = useState(current?.linkedResultId ?? "")
  const [definition, setDefinition] = useState<PlanDefinition>(current?.definition ?? {
    title: "", start: "", target: "", reviewDates: [""], objectives: [newObjective()], developmentRecommendation: "",
  })
  const options = useQuery({ queryKey: ["performance", company, "plans", "options"], queryFn: ({ signal }) => api.options(company, signal) })
  const results = useQuery({ queryKey: ["performance", company, "plans", "results", employeeId], enabled: Boolean(employeeId),
    queryFn: ({ signal }) => api.results(company, employeeId, signal) })
  const mutation = useMutation({ mutationFn: () => save({
    creationKey, employeeId, supervisorEmployeeId, finalResultId: result || null, definition, rowVersion: current?.rowVersion,
  }) })
  const update = (value: Partial<PlanDefinition>) => setDefinition(previous => ({ ...previous, ...value }))
  if (options.error) return <Alert variant="destructive">{options.error.message}</Alert>
  if (options.isPending) return <LoadingState className="p-0">Loading eligible employments…</LoadingState>
  const selectedEmployee = options.data.employees.find(x => x.id === employeeId)
  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {results.error && <Alert variant="destructive">{results.error.message}</Alert>}
    <fieldset className="space-y-4" disabled={mutation.isPending}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Employee">
          <SearchableSelect required disabled={!!current} value={employeeId}
          selectedLabel={current?.plan.employeeName} options={options.data.employees.map(item => ({ value: item.id, label: item.name }))}
          onValueChange={id => {
            setEmployee(id)
            setResult("")
            setSupervisor(options.data.employees.find(x => x.id === id)?.supervisorId ?? "")
          }} />
        </FormField>
        <FormField label="Responsible supervisor">
          <SearchableSelect required value={supervisorEmployeeId}
          options={options.data.supervisors.filter(x => x.id !== employeeId).map(item => ({ value: item.id, label: item.name }))}
          onValueChange={setSupervisor} />
        </FormField>
        {selectedEmployee && results.data && results.data.length > 0 && <FormField label="Finalized evaluation reference">
          <SearchableSelect value={result} options={results.data.map(item => ({ value: item.id, label: item.name }))} onValueChange={setResult} />
        </FormField>}
        <FormField label="Plan title">
          <Input required maxLength={150} value={definition.title} onChange={e => update({ title: e.target.value })} />
        </FormField>
        <FormField label="Start date">
          <Input required type="date" value={definition.start} onChange={e => update({ start: e.target.value })} />
        </FormField>
        <FormField label="Target completion date">
          <Input required type="date" min={definition.start} value={definition.target}
          onChange={e => update({ target: e.target.value })} />
        </FormField>
        <FormField className="sm:col-span-2" label="Development recommendation">
          <Input maxLength={2000}
          value={definition.developmentRecommendation ?? ""} onChange={e => update({ developmentRecommendation: e.target.value })} />
        </FormField>
      </div>
      <fieldset className="space-y-2 rounded-lg border p-3">
        <legend>Review dates</legend>
        {definition.reviewDates.map((date, index) => <div key={index} className="flex flex-wrap items-center gap-2">
          <Input aria-label={"Review date " + (index + 1)} required type="date" min={definition.start} max={definition.target} value={date}
            onChange={e => update({ reviewDates: definition.reviewDates.map((value, position) => position === index ? e.target.value : value) })} />
          <Button variant="outline" disabled={definition.reviewDates.length <= 1}
            onClick={() => update({ reviewDates: definition.reviewDates.filter((_, position) => position !== index) })}>Remove date</Button>
        </div>)}
        <Button variant="outline" disabled={definition.reviewDates.length >= 24}
          onClick={() => update({ reviewDates: [...definition.reviewDates, ""] })}>Add review date</Button>
      </fieldset>
      {definition.objectives.map((objective, index) => <fieldset className="space-y-3 rounded-lg border p-3" key={index}>
        <legend>Objective {index + 1}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {fields.map(field => <FormField key={field.key} label={field.label}>
            <Input required maxLength={field.limit}
            value={objective[field.key]} onChange={e => update({ objectives: definition.objectives.map((item, position) =>
              position === index ? { ...item, [field.key]: e.target.value } : item) })} />
          </FormField>)}
        </div>
        <Button variant="outline" disabled={definition.objectives.length <= 1}
          onClick={() => update({ objectives: definition.objectives.filter((_, position) => position !== index) })}>Remove objective</Button>
      </fieldset>)}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={definition.objectives.length >= 25}
          onClick={() => update({ objectives: [...definition.objectives, newObjective()] })}>Add objective</Button>
        <Button type="submit" disabled={mutation.isPending || !employeeId || !supervisorEmployeeId}>Save plan draft</Button>
      </div>
    </fieldset>
  </form>
}
