import type { MyOvertimeActivityRow } from "./overtime-api"
import { compensationStatuses, verificationOutcomes } from "./verification-api"

export function MyOvertimeProgress({ entry }: { entry: MyOvertimeActivityRow }) {
  return <div className="space-y-1 text-sm">
    <p>{verificationOutcomes[entry.outcome]} · {entry.actualMinutes} actual minutes · {entry.verifiedMinutes} verified minutes</p>
    {entry.compensation.map((item, index) => <p key={index}>
      {item.kind === 0 ? "Payroll" : "CTO"} · {compensationStatuses[item.status]}
      {item.leaveDays !== null && ` · ${item.leaveDays} Leave days`}{item.expiresOn && ` · Expires ${item.expiresOn}`}
    </p>)}
  </div>
}
