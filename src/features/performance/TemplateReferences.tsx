import { FormField } from "@/components/ui/form-field"
import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { EvaluationType, RatingLevel, RatingScale, RatingThreshold, Ratings } from "./templates-api"

function ReferenceIdentity({ code, name, existing, setCode, setName }: {
  code: string; name: string; existing: boolean; setCode: (value: string) => void; setName: (value: string) => void
}) {
  return <div className="grid gap-3 sm:grid-cols-2">
    <FormField label="Name">
      <Input required maxLength={100} value={name} onChange={e => setName(e.target.value)} />
    </FormField>
    <FormField label="Code">
      <Input required disabled={existing} maxLength={40} pattern="[A-Za-z0-9\-]+" value={code} onChange={e => setCode(e.target.value)} />
    </FormField>
  </div>
}

export function TypeEditor({ type, save }: {
  type?: EvaluationType; save: (code: string, name: string) => Promise<void>
}) {
  const [code, setCode] = useState(type?.code ?? "")
  const [name, setName] = useState(type?.name ?? "")
  const mutation = useMutation({ mutationFn: () => save(code, name) })

  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-4" disabled={mutation.isPending}>
      <ReferenceIdentity code={code} name={name} existing={!!type} setCode={setCode} setName={setName} />
      <Button type="submit" disabled={mutation.isPending}>Save evaluation type</Button>
    </fieldset>
  </form>
}

export function ScaleEditor({ scale, manage, save }: {
  scale?: RatingScale; manage: boolean; save: (code: string, name: string, ratings: Ratings) => Promise<void>
}) {
  const [code, setCode] = useState(scale?.code ?? "")
  const [name, setName] = useState(scale?.name ?? "")
  const [levels, setLevels] = useState<RatingLevel[]>(scale?.ratings.levels ?? [
    { value: 1, label: "", description: "" }, { value: 2, label: "", description: "" },
  ])
  const [thresholds, setThresholds] = useState<RatingThreshold[]>(scale?.ratings.thresholds ?? [{ minimum: 1, label: "" }])
  const mutation = useMutation({ mutationFn: () => save(code, name, { levels, thresholds }) })
  const updateLevel = (index: number, item: Partial<RatingLevel>) =>
    setLevels(current => current.map((level, i) => i === index ? { ...level, ...item } : level))
  const updateThreshold = (index: number, item: Partial<RatingThreshold>) =>
    setThresholds(current => current.map((threshold, i) => i === index ? { ...threshold, ...item } : threshold))

  if (!manage) return <div className="space-y-4">
    <h3 className="text-base font-medium">Rating levels</h3>
    <ul className="list-disc pl-5">{levels.map(level => <li key={level.value}>{level.value} · {level.label}
      {level.description && <p className="text-muted-foreground">{level.description}</p>}</li>)}</ul>
    <h3 className="text-base font-medium">Classification thresholds</h3>
    <ul className="list-disc pl-5">{thresholds.map(threshold => <li key={threshold.minimum}>{threshold.minimum} · {threshold.label}</li>)}</ul>
  </div>

  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset disabled={mutation.isPending} className="space-y-4">
      <ReferenceIdentity code={code} name={name} existing={!!scale} setCode={setCode} setName={setName} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-medium">Rating levels</h3>
        <Button variant="outline" disabled={levels.length >= 20}
          onClick={() => setLevels(current => [...current, { value: 0, label: "", description: "" }])}>Add rating</Button>
      </div>
      {levels.map((level, i) => <fieldset key={i} className="space-y-2 rounded-lg border p-3">
        <legend>Rating {i + 1}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <FormField label="Value">
            <Input type="number" required min="0" max="100" step="0.01" value={level.value}
            onChange={e => updateLevel(i, { value: Number(e.target.value) })} />
          </FormField>
          <FormField label="Label">
            <Input required maxLength={100} value={level.label}
            onChange={e => updateLevel(i, { label: e.target.value })} />
          </FormField>
          <FormField className="sm:col-span-2" label="Description">
            <Input maxLength={1000} value={level.description ?? ""}
            onChange={e => updateLevel(i, { description: e.target.value })} />
          </FormField>
        </div>
        <Button variant="outline" disabled={levels.length <= 2} onClick={() => setLevels(current => current.filter((_, index) => index !== i))}>Remove rating</Button>
      </fieldset>)}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-medium">Classification thresholds</h3>
        <Button variant="outline" disabled={thresholds.length >= 20}
          onClick={() => setThresholds(current => [...current, { minimum: 0, label: "" }])}>Add threshold</Button>
      </div>
      <p className="text-sm text-muted-foreground">The lowest threshold must match the lowest rating value.</p>
      {thresholds.map((threshold, i) => <fieldset key={i} className="space-y-2 rounded-lg border p-3">
        <legend>Threshold {i + 1}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <FormField label="Minimum">
            <Input type="number" required min="0" max="100" step="0.01" value={threshold.minimum}
            onChange={e => updateThreshold(i, { minimum: Number(e.target.value) })} />
          </FormField>
          <FormField label="Classification">
            <Input required maxLength={100} value={threshold.label}
            onChange={e => updateThreshold(i, { label: e.target.value })} />
          </FormField>
        </div>
        <Button variant="outline" disabled={thresholds.length <= 1}
          onClick={() => setThresholds(current => current.filter((_, index) => index !== i))}>Remove threshold</Button>
      </fieldset>)}
      <Button type="submit" disabled={mutation.isPending}>Save rating scale</Button>
    </fieldset>
  </form>
}
