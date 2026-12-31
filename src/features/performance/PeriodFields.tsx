import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import type { Deadlines, HistoryItem } from "./periods-api"

const fields = [
  { key: "goalSetting", label: "Goal-setting deadline" },
  { key: "selfAssessment", label: "Self-assessment deadline" },
  { key: "supervisor", label: "Supervisor evaluation deadline" },
  { key: "finalReview", label: "Final review deadline" },
] as const

export function DeadlineFields({ deadlines, change }: { deadlines: Deadlines; change: (value: Deadlines) => void }) {
  return <div className="grid gap-3 sm:grid-cols-2">{fields.map(({ key, label }) =>
    <FormField key={key} label={label}>
      <Input required type="date" value={deadlines[key]}
      onChange={e => change({ ...deadlines, [key]: e.target.value })} />
    </FormField>)}</div>
}

export function DeadlineSummary({ deadlines }: { deadlines: Deadlines }) {
  return <dl className="grid gap-3 sm:grid-cols-2">{fields.map(({ key, label }) => <div key={key}>
    <dt className="text-sm text-muted-foreground">{label}</dt><dd>{deadlines[key]}</dd>
  </div>)}</dl>
}

export function PerformanceHistory({ events }: { events: HistoryItem[] }) {
  return <ol className="space-y-3">{events.map((event, index) => <li key={index} className="rounded-lg border p-3">
    <div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{event.action}</p>
      <time className="text-sm text-muted-foreground" dateTime={event.occurredAtUtc}>{new Date(event.occurredAtUtc).toLocaleString()}</time></div>
    {event.reason && <p className="whitespace-pre-wrap">{event.reason}</p>}
  </li>)}</ol>
}
