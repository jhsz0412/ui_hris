import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { DirectoryRows } from "@/components/directory/DirectorySurface"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { schedulesApi, type AssignmentPreviewDay, type ReconciliationItem, type ScheduleDay } from "./scheduling-api"

const shiftTypes = ["", "Day", "Mid", "Night", "Split", "Flexible"]
const scheduleTime = (value?: string | null) => value?.slice(0, 16).replace("T", " ") ?? ""
const times = (start?: string | null, end?: string | null) => `${scheduleTime(start)} to ${scheduleTime(end)}`

export function ScheduleShiftSummary({ day }: { day: ScheduleDay | AssignmentPreviewDay }) {
  const type = shiftTypes[day.shiftType ?? 0]
  return <span>{[day.shiftName ?? "Shift", type, day.isOvernight && "Overnight"].filter(Boolean).join(" · ")}</span>
}

export function ScheduleShiftDetails({ day }: { day: ScheduleDay | AssignmentPreviewDay }) {
  const flexible = day.flexibleWindow
  return <div className="space-y-2 text-sm">
    <p>{[day.shiftCode, day.shiftVersion && `Shift version ${day.shiftVersion}`, day.timeZoneId,
      `${day.expectedMinutes} expected minutes`].filter(Boolean).join(" · ")}</p>
    {flexible ? <>
      <p>Time-in window {times(flexible.earliestTimeIn, flexible.latestTimeIn)}</p>
      <p>Latest time out {scheduleTime(flexible.latestTimeOut)} · {flexible.breakRule === 2 ? "Flexible breaks" : "Fixed breaks"}</p>
      {flexible.coreStart && <p>Core hours {times(flexible.coreStart, flexible.coreEnd)}</p>}
    </> : day.startsAt && <p>{times(day.startsAt, day.endsAt)}</p>}
    {!!day.workingIntervals?.length && <div>
      <p className="font-medium">{flexible ? "Reference working intervals" : "Working intervals"}</p>
      <ul>{day.workingIntervals.map(item => <li key={item.start}>{times(item.start, item.end)}</li>)}</ul>
    </div>}
    {!!day.breaks?.length && <ul>{day.breaks.map(item => <li key={item.interval.start}>
      {item.isSegmentGap ? "Split shift gap" : item.isPaid ? "Paid break" : "Unpaid break"} {times(item.interval.start, item.interval.end)}
    </li>)}</ul>}
  </div>
}

export function ReconciliationRows({ items, names }: { items?: ReconciliationItem[] | null; names?: Map<string, string> }) {
  if (!items?.length) return null
  return <div className="space-y-2">
    <h4 className="text-sm font-semibold">Leave and overtime requiring reconciliation</h4>
    <ul className="max-h-56 space-y-2 overflow-auto text-sm">
      {items.map(item => <li key={`${item.recordType}-${item.recordId}-${item.employeeId}-${item.workDate}`}>
        {item.recordType} · {item.status} · {item.workDate}{names?.get(item.employeeId) && ` · ${names.get(item.employeeId)}`}
        <p>{item.message}</p>
        {item.recordId !== "00000000-0000-0000-0000-000000000000" &&
          <p className="break-all text-xs text-muted-foreground">Record {item.recordId}</p>}
      </li>)}
    </ul>
  </div>
}

function PublicationHistory({ company, day }: { company: string; day: ScheduleDay }) {
  const [requested, setRequested] = useState(false)
  const history = useQuery({
    queryKey: ["scheduling", company, "history", day.employeeId, day.workDate, day.revisionId],
    queryFn: ({ signal }) => schedulesApi.history(company, day.employeeId, day.workDate, signal),
    enabled: requested, retry: false,
  })
  return <div className="mt-4 space-y-2">
    {!requested ? <Button variant="outline" onClick={() => setRequested(true)}>View publication history</Button>
      : history.error ? <ErrorState className="p-4" message={history.error.message} onRetry={() => void history.refetch()} />
      : history.data ? <div className="space-y-2">
        <h3 className="text-base font-medium">Publication history</h3>
        {history.data.map(item => <details key={item.revisionId} className="rounded-md border p-2">
          <summary className="cursor-pointer">Revision {item.revision} · {item.isCurrent ? "Current" : "Superseded"} · {item.status === 2 ? "Rest day" : <ScheduleShiftSummary day={item} />}</summary>
          {item.status === 1 && <ScheduleShiftDetails day={item} />}
        </details>)}
      </div> : <LoadingState className="p-0">Loading history…</LoadingState>}
  </div>
}

export function ScheduleDayRows({ days, names, company }: { days: ScheduleDay[]; names?: Map<string, string>; company?: string }) {
  const [open, setOpen] = useState<ScheduleDay>()
  return <>
    <DirectoryRows rows={days.map(day => ({ ...day, id: day.employeeId + "/" + day.workDate }))} label="Schedule days" columns={[
      { key: "date", label: "Work date", primary: true, cell: day => day.workDate },
      ...(names ? [{ key: "employee", label: "Employee", cell: (day: ScheduleDay) => names.get(day.employeeId) ?? "Employment" }] : []),
      { key: "status", label: "Schedule", cell: day => day.status === 0 ? "Missing coverage" : day.status === 2 ? "Rest day"
        : day.status === 3 ? day.holidayName ?? "Company holiday"
        : <><ScheduleShiftSummary day={day} />{day.holidayName && ` · ${day.holidayName}`}</> },
      { key: "interval", label: "Local times", cell: day => day.flexibleWindow
        ? `Time in ${times(day.flexibleWindow.earliestTimeIn, day.flexibleWindow.latestTimeIn)}`
        : day.startsAt ? times(day.startsAt, day.endsAt) : "" },
      { key: "minutes", label: "Expected minutes", cell: day => day.status ? day.expectedMinutes : "" },
      ...(names ? [{ key: "publication", label: "Publication", cell: (day: ScheduleDay) => day.isPublished ? "Published" : "Unpublished" }] : []),
      { key: "actions", label: "Actions", actions: true, cell: day => (day.status === 1 || (company && day.isPublished)) &&
        <Button size="sm" variant="outline" onClick={() => setOpen(day)}>Details</Button> },
    ]} />
    {open && <Dialog title={open.status === 2 ? "Rest day" : open.status === 3 ? open.holidayName ?? "Company holiday" : open.shiftName ?? "Shift"} onClose={() => setOpen(undefined)}>
      {open.status === 1 && <p className="mb-2"><ScheduleShiftSummary day={open} />{open.revision && ` · Publication revision ${open.revision}`}</p>}
      {open.status === 1 && <ScheduleShiftDetails day={open} />}
      {company && open.isPublished && <PublicationHistory company={company} day={open} />}
    </Dialog>}
  </>
}
