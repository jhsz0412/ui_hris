import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import type { WorkContext } from "./attendance-applications-api"

export function AttendanceTimeFields({ type, work, details }: {
  type: number; work?: WorkContext; details?: Record<string, unknown>
}) {
  if (type === 4) return <section className="space-y-2 text-sm">
    <p>Actual time in {work?.arrival?.punch.time.replace("T", " ") ?? "Unavailable"}</p>
    <p>Grace period {work?.schedule.captureWindow?.graceEnabled ? `${work.schedule.captureWindow.graceMinutes} minutes` : "Disabled"}</p>
    {work?.arrival && <p>Estimated tardiness {work.arrival.minutes} minutes</p>}
    <div className="grid gap-2 sm:grid-cols-2">
      <FormField label="Requested excused minutes"><Input required name="excusedMinutes" type="number" min={1} max={work?.arrival?.minutes || undefined}
        defaultValue={Number(details?.excusedMinutes) || undefined} /></FormField>
      <FormField label="Reason category"><Input required name="category" maxLength={80} defaultValue={String(details?.category ?? "")} /></FormField>
    </div>
  </section>
  return <section className="space-y-2 text-sm">
    <p>Actual time out {work?.departure?.time.replace("T", " ") ?? "Unavailable"}</p>
    <FormField label="Requested time out"><Input required name="requestedTimeOut" type="datetime-local"
      defaultValue={String(details?.requestedTimeOut ?? "").slice(0, 16)} /></FormField>
  </section>
}

export function AttendanceTimeSnapshot({ snapshot }: { snapshot: Record<string, unknown> }) {
  if (typeof snapshot.requestedMinutes !== "number") return null
  return <section className="space-y-1 text-sm" aria-label="Validated attendance exception">
    <p>Requested {snapshot.requestedMinutes} minutes</p>
    {typeof snapshot.estimatedMinutes === "number" && <p>Estimated tardiness {snapshot.estimatedMinutes} minutes</p>}
    {typeof snapshot.requestedTime === "string" && <p>Requested time {snapshot.requestedTime.replace("T", " ")}</p>}
    {typeof snapshot.category === "string" && <p>{snapshot.category}</p>}
  </section>
}
