import type { Day } from "./leave-application-api"

export function LeaveCoveredTimes({ day }: { day: Day }) {
  if (!day.coveredIntervals?.length) return null
  return <div className="mt-1 text-xs text-muted-foreground">
    <span>{day.calendarTimeZoneId}{day.coveredMinutes != null && ` · ${day.coveredMinutes} working minutes`}</span>
    <ul aria-label="Covered working times">
      {day.coveredIntervals.map(item => <li key={item.start}>
        <time dateTime={item.start}>{item.start.replace("T", " ")}</time> to <time dateTime={item.end}>{item.end.replace("T", " ")}</time>
      </li>)}
    </ul>
  </div>
}
