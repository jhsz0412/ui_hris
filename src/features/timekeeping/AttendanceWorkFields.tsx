import { useState } from "react"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

export function WorkPortionField({ portion, onChange }: { portion: number; onChange: (value: number) => void }) {
  return <FormField label="Portion"><Select name="portion" value={portion} onChange={event => onChange(Number(event.target.value))}>
    <option value={1}>Full day</option><option value={2}>First half</option>
    <option value={3}>Second half</option><option value={4}>Hourly</option>
  </Select></FormField>
}

export function WorkClockFields({ details, fromLabel = "From time", toLabel = "To time" }: {
  details?: Record<string, unknown>; fromLabel?: string; toLabel?: string
}) {
  return <div className="grid gap-2 sm:grid-cols-2">
    <FormField label={fromLabel}><Input required name="fromTime" type="time" defaultValue={String(details?.fromTime ?? "").slice(0, 5)} /></FormField>
    <FormField label="Start day"><Select name="startDayOffset" defaultValue={Number(details?.startDayOffset ?? 0)}>
      <option value={0}>Work date</option><option value={1}>Next day</option>
    </Select></FormField>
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

export function AuthorizedWorkSummary({ snapshot }: { snapshot: Record<string, unknown> }) {
  if (typeof snapshot.requestedMinutes !== "number") return null
  const days = snapshot.days as { schedule: { workDate: string; shiftName?: string }; requestedMinutes: number }[] | undefined
  return <section aria-label="Requested work hours" className="space-y-1 text-sm">
    <p>{Number((snapshot.requestedMinutes / 60).toFixed(2))} requested hours</p>
    {typeof snapshot.category === "string" && <p>{snapshot.category} · {String(snapshot.location ?? "")}</p>}
    {typeof snapshot.purpose === "string" && <p>{snapshot.purpose}</p>}
    {typeof snapshot.activities === "string" && <p>{snapshot.activities}</p>}
    {!!days?.length && <ul>{days.map(day => <li key={day.schedule.workDate}>
      {day.schedule.workDate} · {day.schedule.shiftName ?? "Rest day"} · {day.requestedMinutes} min
    </li>)}</ul>}
  </section>
}
