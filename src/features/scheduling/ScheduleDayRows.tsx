import { useState } from "react"
import { DirectoryRows } from "@/components/directory/DirectorySurface"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import type { ScheduleDay } from "./scheduling-api"

export function ScheduleDayRows({ days, names }: { days: ScheduleDay[]; names?: Map<string, string> }) {
  const [open, setOpen] = useState<ScheduleDay>()
  return <>
    <DirectoryRows rows={days.map(day => ({ ...day, id: day.employeeId + "/" + day.workDate }))} label="Schedule days" columns={[
      { key: "date", label: "Work date", primary: true, cell: day => day.workDate },
      ...(names ? [{ key: "employee", label: "Employee", cell: (day: ScheduleDay) => names.get(day.employeeId) ?? "Employment" }] : []),
      { key: "status", label: "Schedule", cell: day => day.status === 0 ? "Missing coverage" : day.status === 2 ? "Rest day"
        : day.status === 3 ? day.holidayName ?? "Company holiday"
        : day.holidayName ? day.shiftName + " · " + day.holidayName : day.shiftName },
      { key: "interval", label: "Local times", cell: day => day.startsAt ? day.startsAt.slice(0, 16).replace("T", " ") + " to " + day.endsAt?.slice(0, 16).replace("T", " ") : "" },
      { key: "minutes", label: "Expected minutes", cell: day => day.status ? day.expectedMinutes : "" },
      ...(names ? [{ key: "publication", label: "Publication", cell: (day: ScheduleDay) => day.isPublished ? "Published" : "Unpublished" }] : []),
      { key: "actions", label: "Actions", actions: true, cell: day => day.status === 1 &&
        <Button size="sm" variant="outline" onClick={() => setOpen(day)}>Details</Button> },
    ]} />
    {open && <Dialog title={open.shiftName ?? "Shift"} onClose={() => setOpen(undefined)}>
      <p>{open.timeZoneId} · {open.expectedMinutes} expected minutes</p>
      <p>{open.startsAt} to {open.endsAt}</p>
      {open.breaks.length ? <ul className="mt-3">{open.breaks.map(item => <li key={item.interval.start}>
        {item.isPaid ? "Paid" : "Unpaid"} break {item.interval.start} to {item.interval.end}
      </li>)}</ul> : <p className="mt-3">No breaks.</p>}
    </Dialog>}
  </>
}
