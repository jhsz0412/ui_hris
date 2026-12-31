import type { ApprovalProgress, HistoryItem } from "./leave-application-api"

const eventLabels: Record<string, string> = {
  Recorded: "Existing status recorded", DraftCreated: "Draft created", DraftCopied: "Draft copied",
  RoutingStarted: "Routing started", RoutingFailed: "Routing failed", Submitted: "Approval requested",
  ApprovalApplied: "Approval outcome applied", ApprovedLeaveCancelled: "Approved leave cancelled",
}

export function LeaveApplicationHistory({ history }: { history?: HistoryItem[] }) {
  return <section aria-label="Status history" className="space-y-2">
    <h3 className="text-base font-medium">Status history</h3>
    {history?.length ? <ol className="space-y-2 text-sm">{history.map(event => <li key={event.sequence}>
      <p>{eventLabels[event.kind] ?? event.kind} · {event.status}</p>
      <time className="text-muted-foreground" dateTime={event.occurredAtUtc}>{new Date(event.occurredAtUtc).toLocaleString()}</time>
      {event.reason && <p className="whitespace-pre-wrap break-words">{event.reason}</p>}
    </li>)}</ol> : <p className="text-sm text-muted-foreground">No status history.</p>}
  </section>
}

export function LeaveApprovalLevels({ progress }: { progress: ApprovalProgress }) {
  return <section aria-label="Approval progress">
    <h3 className="text-base font-medium">Approval progress</h3>
    <p className="text-sm">{progress.status}{progress.deliveryStatus === "AwaitingConsumer" && " · Leave update pending"}</p>
    <ol className="text-sm">{progress.levels.map(level => <li key={level.number}>
      {level.name} · {level.status} · {level.approvedTasks}/{level.totalTasks} approved
    </li>)}</ol>
  </section>
}
