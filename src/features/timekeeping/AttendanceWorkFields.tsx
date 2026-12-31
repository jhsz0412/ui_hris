import { useState } from "react"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"

export function WorkPortionField({ portion, onChange }: { portion: number; onChange: (value: number) => void }) {
  return <FormField label="Portion"><Select name="portion" value={portion} onChange={event => onChange(Number(event.target.value))}>
    <option value={1}>Full day</option><option value={2}>First half</option>
    <option value={3}>Second half</option><option value={4}>Hourly</option>
  </Select></FormField>
}

export function WorkClockFields({ details, fromLabel = "From time", toLabel = "To time", startsOnWorkDate = false }: {
  details?: Record<string, unknown>; fromLabel?: string; toLabel?: string; startsOnWorkDate?: boolean
}) {
  return <div className="grid gap-2 sm:grid-cols-2">
    <FormField label={fromLabel}><Input required name="fromTime" type="time" defaultValue={String(details?.fromTime ?? "").slice(0, 5)} /></FormField>
    {!startsOnWorkDate && <FormField label="Start day"><Select name="startDayOffset" defaultValue={Number(details?.startDayOffset ?? 0)}>
      <option value={0}>Work date</option><option value={1}>Next day</option>
    </Select></FormField>}
    <FormField label={toLabel}><Input required name="toTime" type="time" defaultValue={String(details?.toTime ?? "").slice(0, 5)} /></FormField>
    <FormField label="End day"><Select name="endDayOffset" defaultValue={Number(details?.endDayOffset ?? 0)}>
      <option value={0}>Work date</option><option value={1}>Next day</option>
    </Select></FormField>
  </div>
}

export function OffsiteFields({ categories, details }: { categories: string[]; details?: Record<string, unknown> }) {
  const [portion, setPortion] = useState(Number(details?.portion ?? 1))
  const value = (key: string) => String(details?.[key] ?? "")
  return <section className="space-y-3" aria-label="Official Business details">
    <div className="grid gap-2 sm:grid-cols-2">
      <WorkPortionField portion={portion} onChange={setPortion} />
      <FormField label="Official Business type"><Select required name="category" defaultValue={value("category")}>
        <option value="">Select a type</option>
        {categories.map(category => <option key={category} value={category}>{category}</option>)}
      </Select></FormField>
      <FormField label="Destination"><Input required name="location" maxLength={200} defaultValue={value("location")} /></FormField>
      <FormField label="Organization or client"><Input required name="organization" maxLength={200} defaultValue={value("organization")} /></FormField>
      <FormField label="Purpose"><Input required name="purpose" maxLength={500} defaultValue={value("purpose")} /></FormField>
      <FormField label="Contact person"><Input name="contact" maxLength={150} defaultValue={value("contact")} /></FormField>
      <FormField label="Contact number"><Input name="phone" type="tel" maxLength={50} defaultValue={value("phone")} /></FormField>
    </div>
    {portion === 4 && <WorkClockFields details={details} />}
    <FormField label="Expected activities"><Textarea required name="activities" maxLength={1000} defaultValue={value("activities")} /></FormField>
  </section>
}

export function RemoteWorkFields({ categories, details }: { categories: string[]; details?: Record<string, unknown> }) {
  const [portion, setPortion] = useState(Number(details?.portion ?? 1))
  const value = (key: string) => String(details?.[key] ?? "")
  return <section className="space-y-3" aria-label="Remote Work details">
    <div className="grid gap-2 sm:grid-cols-2">
      <WorkPortionField portion={portion} onChange={setPortion} />
      <FormField label="Remote work type"><Select required name="category" defaultValue={value("category")}>
        <option value="">Select a type</option>
        {categories.map(category => <option key={category} value={category}>{category}</option>)}
      </Select></FormField>
      <FormField label="Work location"><Input required name="location" maxLength={200} defaultValue={value("location")} /></FormField>
      <FormField label="Contact availability"><Input name="contact" maxLength={150} defaultValue={value("contact")} /></FormField>
    </div>
    <WorkClockFields details={details} fromLabel="Planned time in" toLabel="Planned time out" />
    <div className="grid gap-2 sm:grid-cols-2">
      {(["Start", "End"] as const).map(part => <div className="grid gap-2" key={part}>
        <FormField label={`Planned break ${part.toLowerCase()}`}>
          <Input name={`break${part}`} type="time" defaultValue={value(`break${part}`).slice(0, 5)} />
        </FormField>
        <FormField label={`Break ${part.toLowerCase()} day`}>
          <Select name={`break${part}DayOffset`} defaultValue={value(`break${part}DayOffset`) || "0"}>
            <option value="0">Work date</option><option value="1">Next day</option>
          </Select>
        </FormField>
      </div>)}
    </div>
    <FormField label="Expected tasks or deliverables"><Textarea required name="activities" maxLength={1000} defaultValue={value("activities")} /></FormField>
  </section>
}

export function AuthorizedWorkSummary({ snapshot }: { snapshot: Record<string, unknown> }) {
  if (typeof snapshot.requestedMinutes !== "number") return null
  const days = snapshot.days as {
    schedule: { workDate: string; shiftName?: string }
    requestedMinutes: number
    plannedSpan?: { start: string; end: string }
    plannedBreak?: { start: string; end: string }
  }[] | undefined
  const time = (value: string) => value.slice(11, 16)
  return <section aria-label="Requested work hours" className="space-y-1 text-sm">
    <p>{Number((snapshot.requestedMinutes / 60).toFixed(2))} requested hours</p>
    {typeof snapshot.category === "string" && <p>{snapshot.category} · {String(snapshot.location ?? "")}</p>}
    {typeof snapshot.purpose === "string" && <p>{snapshot.purpose}</p>}
    {typeof snapshot.activities === "string" && <p>{snapshot.activities}</p>}
    {typeof snapshot.contact === "string" && <p>{snapshot.contact}</p>}
    {!!days?.length && <ul>{days.map(day => <li key={day.schedule.workDate}>
      {day.schedule.workDate} · {day.schedule.shiftName ?? "Rest day"} · {day.requestedMinutes} min
      {day.plannedSpan && <span> · {time(day.plannedSpan.start)}–{time(day.plannedSpan.end)}</span>}
      {day.plannedBreak && <span> · Break {time(day.plannedBreak.start)}–{time(day.plannedBreak.end)}</span>}
    </li>)}</ul>}
  </section>
}

export function RestDayFields({ details, scheduleStatus }: { details?: Record<string, unknown>; scheduleStatus?: number }) {
  const classification = ["No published schedule", "Working day", "Rest day", "Holiday"][scheduleStatus ?? 0]
  return <section className="space-y-3" aria-label="Rest Day Work details">
    {scheduleStatus !== undefined && <p className="text-sm">Schedule classification · {classification}</p>}
    <WorkClockFields details={details} startsOnWorkDate />
    <FormField label="Break minutes"><Input required type="number" name="breakMinutes" min={0} max={1439}
      defaultValue={Number(details?.breakMinutes ?? 0)} /></FormField>
    <FormField label="Expected activities"><Textarea required name="activities" maxLength={1000}
      defaultValue={String(details?.activities ?? "")} /></FormField>
    <label className="flex items-center gap-2 text-sm">
      <Checkbox name="requiresOvertime" defaultChecked={details?.requiresOvertime === true} />
      Requires separate overtime authorization
    </label>
  </section>
}
