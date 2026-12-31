import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { SearchableMultiSelect } from "@/components/ui/searchable-select"
import { Select } from "@/components/ui/select"
import type { CorrectionLine, WorkContext } from "./attendance-applications-api"

const labels = ["", "Missing time in", "Missing time out", "Missing break in/out", "Incorrect time in",
  "Incorrect time out", "Incorrect break record", "Missing attendance record"]
const times = [
  ["timeIn", "Requested time in", [1, 4, 7]], ["timeOut", "Requested time out", [2, 5, 7]],
  ["breakStart", "Requested break start", [3, 6, 7]], ["breakEnd", "Requested break end", [3, 6, 7]],
] as const

export function WorkEvidence({ context }: { context: WorkContext }) {
  const schedule = context.schedule
  return <section className="space-y-2 text-sm" aria-label="Published schedule and attendance evidence">
    <p className="font-medium">{schedule.shiftName ?? (schedule.status === 2 ? "Rest day" : "No assigned working shift")}
      {schedule.startsAt && ` · ${schedule.startsAt.slice(11, 16)} to ${schedule.endsAt?.slice(11, 16)}`}
      {` · ${context.timeZone}`}</p>
    {!!context.punches.length && <details>
      <summary className="cursor-pointer">Original punches ({context.punches.length})</summary>
      <ul>{context.punches.map(punch => <li key={punch.id}>{punch.time.replace("T", " ")} · {punch.state} · {punch.source}</li>)}</ul>
    </details>}
  </section>
}

export function DtrFields({ lines, onChange, context }: {
  lines: CorrectionLine[]; onChange: (lines: CorrectionLine[]) => void; context?: WorkContext
}) {
  function update(index: number, line: CorrectionLine) {
    onChange(lines.map((current, item) => item === index ? line : current))
  }
  return <section className="space-y-2" aria-label="DTR corrections">
    {context && context.schedule.status !== 1 && <Alert>A published working shift is required for corrections.</Alert>}
    {lines.map((line, index) => <fieldset key={index} className="space-y-2 rounded-md border border-border p-3">
      <legend className="text-sm font-medium">Correction {index + 1}</legend>
      <FormField label="Correction type">
        <Select value={line.type} onChange={event => update(index, { type: Number(event.target.value), originalIds: [] })}>
          {labels.slice(1).map((name, item) => <option key={name} value={item + 1}>{name}</option>)}
        </Select>
      </FormField>
      {line.type >= 4 && line.type <= 6 && <FormField label="Original punches">
        <SearchableMultiSelect aria-label="Original punches" value={line.originalIds}
          onValueChange={originalIds => update(index, { ...line, originalIds })}
          options={context?.punches.map(punch => ({ value: punch.id, label: `${punch.time.replace("T", " ")} · ${punch.state}` })) ?? []} />
      </FormField>}
      <div className="grid gap-2 sm:grid-cols-2">
        {times.map(([key, label, types]) => (types as readonly number[]).includes(line.type) && <FormField key={key} label={label}>
          <Input type="datetime-local" value={line[key]?.slice(0, 16) ?? ""}
            onChange={event => update(index, { ...line, [key]: event.target.value || undefined })} />
        </FormField>)}
      </div>
      {lines.length > 1 && <Button type="button" variant="ghost" onClick={() => onChange(lines.filter((_, item) => item !== index))}>Remove correction</Button>}
    </fieldset>)}
    <Button type="button" variant="outline" disabled={lines.length >= 8}
      onClick={() => onChange([...lines, { type: 1, originalIds: [] }])}>Add correction</Button>
  </section>
}

export function DtrSnapshot({ snapshot }: { snapshot: Record<string, unknown> }) {
  const lines = snapshot.corrections as (CorrectionLine & { original?: { id: string; time: string }[] })[] | undefined
  if (!lines) return null
  return <section aria-label="Validated corrections" className="space-y-2 text-sm">
    <h3 className="font-medium">Validated corrections</h3>
    <ul className="space-y-2">{lines.map((line, index) => <li key={index}>
      <strong>{labels[line.type]}</strong>
      {line.original?.map(punch => <div key={punch.id}>Original {punch.time.replace("T", " ")}</div>)}
      {times.map(([key, label]) => line[key] && <div key={key}>{label} {line[key]?.replace("T", " ")}</div>)}
    </li>)}</ul>
  </section>
}
