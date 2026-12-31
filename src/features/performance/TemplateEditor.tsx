import { FormField } from "@/components/ui/form-field"
import { Checkbox } from "@/components/ui/checkbox"
import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import type { Applicability, Category, Criterion, EvaluationTemplate, EvaluationType, PerformanceChoice, RatingScale, TemplateDefinition } from "./templates-api"

const newCriterion = (): Criterion => ({ name: "", kind: 2, instructions: "", expectations: "", weight: 100, requiresRemarks: false })
const newCategory = (): Category => ({ name: "", weight: 100, criteria: [newCriterion()] })

function move<T>(items: T[], index: number, direction: number) {
  const next = [...items]
  const target = index + direction
  const item = next.splice(index, 1)[0]
  next.splice(target, 0, item)
  return next
}

function OrderActions({ index, count, reorder, remove }: {
  index: number; count: number; reorder: (direction: number) => void; remove: () => void
}) {
  return <div className="flex flex-wrap gap-1">
    <Button variant="outline" disabled={index === 0} onClick={() => reorder(-1)}>Move up</Button>
    <Button variant="outline" disabled={index === count - 1} onClick={() => reorder(1)}>Move down</Button>
    <Button variant="outline" disabled={count === 1} onClick={remove}>Remove</Button>
  </div>
}

function ChoiceField({ label, value, choices, required, change }: {
  label: string; value: string | null; choices: PerformanceChoice[]; required?: boolean; change: (value: string) => void
}) {
  return <FormField label={label}>
    <Select value={value ?? ""} required={required} onChange={event => change(event.target.value)}>
      <option value="">{required ? "Select…" : "Any"}</option>
      {choices.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </Select>
  </FormField>
}

export function TemplateEditor({ template, types, scales, options, save }: {
  template?: EvaluationTemplate
  types: EvaluationType[]
  scales: RatingScale[]
  options: Applicability
  save: (code: string, definition: TemplateDefinition) => Promise<void>
}) {
  const [code, setCode] = useState(template?.code ?? "")
  const [draft, setDraft] = useState<TemplateDefinition>(template?.definition ?? {
    name: "", description: "", evaluationTypeId: "", ratingScaleId: "", departmentId: null,
    positionId: null, employmentTypeId: null, requiresSelfAssessment: true, requiresFinalReview: true,
    categories: [newCategory()],
  })
  const mutation = useMutation({ mutationFn: () => save(code, draft) })
  const update = (changes: Partial<TemplateDefinition>) => setDraft(current => ({ ...current, ...changes }))
  const updateCategory = (index: number, changes: Partial<Category>) =>
    update({ categories: draft.categories.map((category, i) => i === index ? { ...category, ...changes } : category) })
  const positions = options.positions.filter(position => !draft.departmentId ||
    options.assignments.some(item => item.departmentId === draft.departmentId && item.positionId === position.id))

  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    {template?.publishedRevision ? <Alert>Saving creates a draft. Published revisions stay available in history.</Alert> : null}
    <fieldset disabled={mutation.isPending} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Name">
          <Input required maxLength={150} value={draft.name} onChange={e => update({ name: e.target.value })} />
        </FormField>
        <FormField label="Code">
          <Input required disabled={!!template} maxLength={40} pattern="[A-Za-z0-9\-]+" value={code} onChange={e => setCode(e.target.value)} />
        </FormField>
        <ChoiceField label="Evaluation type" required choices={types} value={draft.evaluationTypeId} change={evaluationTypeId => update({ evaluationTypeId })} />
        <ChoiceField label="Rating scale" required choices={scales} value={draft.ratingScaleId} change={ratingScaleId => update({ ratingScaleId })} />
        <ChoiceField label="Department" choices={options.departments} value={draft.departmentId} change={id => update({ departmentId: id || null, positionId: null })} />
        <ChoiceField label="Position" choices={positions} value={draft.positionId} change={id => update({ positionId: id || null })} />
        <ChoiceField label="Employment type" choices={options.employmentTypes} value={draft.employmentTypeId} change={id => update({ employmentTypeId: id || null })} />
        <FormField label="Description">
          <Input maxLength={2000} value={draft.description ?? ""} onChange={e => update({ description: e.target.value })} />
        </FormField>
      </div>
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2"><Checkbox checked={draft.requiresSelfAssessment} onChange={e => update({ requiresSelfAssessment: e.target.checked })} />Require self-assessment</label>
        <label className="flex items-center gap-2"><Checkbox checked={draft.requiresFinalReview} onChange={e => update({ requiresFinalReview: e.target.checked })} />Require final review</label>
        <label className="flex items-center gap-2"><Checkbox checked={draft.requiresCentralApproval ?? false}
          onChange={e => update({ requiresCentralApproval: e.target.checked })} />Require Centralized Approvals</label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-medium">Categories · {draft.categories.reduce((sum, item) => sum + item.weight, 0).toFixed(2)}%</h3>
        <Button variant="outline" disabled={draft.categories.length >= 20} onClick={() => update({ categories: [...draft.categories, newCategory()] })}>Add category</Button>
      </div>
      {draft.categories.map((category, index) => <fieldset key={index} className="space-y-3 rounded-lg border p-3">
        <legend>Category {index + 1}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Category name">
            <Input required maxLength={150} value={category.name} onChange={e => updateCategory(index, { name: e.target.value })} />
          </FormField>
          <FormField label="Category weight (%)">
            <Input required type="number" min="0.01" max="100" step="0.01"
            value={category.weight || ""} onChange={e => updateCategory(index, { weight: Number(e.target.value) })} />
          </FormField>
        </div>
        <OrderActions index={index} count={draft.categories.length}
          reorder={direction => update({ categories: move(draft.categories, index, direction) })}
          remove={() => update({ categories: draft.categories.filter((_, i) => i !== index) })} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-medium">Criteria · {category.criteria.reduce((sum, item) => sum + item.weight, 0).toFixed(2)}%</h4>
          <Button variant="outline" disabled={category.criteria.length >= 50}
            onClick={() => updateCategory(index, { criteria: [...category.criteria, newCriterion()] })}>Add criterion</Button>
        </div>
        {category.criteria.map((criterion, position) => <CriterionFields key={position} criterion={criterion} index={position}
          update={changes => updateCategory(index, { criteria: category.criteria.map((item, i) => i === position ? { ...item, ...changes } : item) })}
          actions={<OrderActions index={position} count={category.criteria.length}
            reorder={direction => updateCategory(index, { criteria: move(category.criteria, position, direction) })}
            remove={() => updateCategory(index, { criteria: category.criteria.filter((_, i) => i !== position) })} />} />)}
      </fieldset>)}
      <Button type="submit" disabled={mutation.isPending}>Save draft</Button>
    </fieldset>
  </form>
}

function CriterionFields({ criterion, index, update, actions }: {
  criterion: Criterion; index: number; update: (value: Partial<Criterion>) => void; actions: React.ReactNode
}) {
  return <fieldset className="space-y-3 rounded-lg border p-3">
    <legend>Criterion {index + 1}</legend>
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label="Criterion name">
        <Input required maxLength={150} value={criterion.name} onChange={e => update({ name: e.target.value })} />
      </FormField>
      <FormField label="Classification">
        <Select value={criterion.kind} onChange={e => update({ kind: Number(e.target.value) })}>
        <option value={1}>KPI</option><option value={2}>Competency</option>
      </Select>
      </FormField>
      <FormField label="Criterion weight (%)">
        <Input required type="number" min="0.01" max="100" step="0.01"
        value={criterion.weight || ""} onChange={e => update({ weight: Number(e.target.value) })} />
      </FormField>
      <FormField label="Instructions">
        <Input maxLength={2000} value={criterion.instructions ?? ""} onChange={e => update({ instructions: e.target.value })} />
      </FormField>
      <FormField className="sm:col-span-2" label="Measurable expectations">
        <Input required maxLength={2000}
        value={criterion.expectations} onChange={e => update({ expectations: e.target.value })} />
      </FormField>
    </div>
    <label className="flex items-center gap-2"><Checkbox checked={criterion.requiresRemarks} onChange={e => update({ requiresRemarks: e.target.checked })} />Require remarks</label>
    {actions}
  </fieldset>
}
