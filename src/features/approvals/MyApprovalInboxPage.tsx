import { toast } from "@/components/ui/toast-manager"
import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { Pager } from "@/components/ui/pager"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ListTree } from "lucide-react"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { PageHeader } from "@/components/ui/page-header"
import { useCompanies } from "@/features/organization/companies/company-api"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { HttpError } from "@/services/http"
import { inboxApi, levelStatus, requestStatus, taskStatus, type InboxRequest, type InboxTask } from "./inbox-api"
import { completionRules, modes } from "./workflows-api"

const title = "My Approval Inbox"
const pageSize = 25
const queryRoot = ["approvals", "inbox"]
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" })
const eventLabels: Record<string, string> = {
  RequestSubmitted: "Request submitted", LevelActivated: "Level activated", LevelApproved: "Level approved",
  LevelRejected: "Level rejected", LevelClosed: "Level closed", TaskApproved: "Task approved", TaskRejected: "Task rejected",
  RequestApproved: "Request approved", RequestRejected: "Request rejected", RequestCancelled: "Request cancelled",
}

function showTime(value: string | null) {
  return value ? dateTime.format(new Date(value)) : "—"
}

function InboxError({ error, retry }: { error: Error; retry: () => void }) {
  const forbidden = error instanceof HttpError && error.status === 403
  return <div className="space-y-3">
    <Alert variant="destructive">{forbidden ? "You do not have approval inbox access in the selected company scope." : error.message}</Alert>
    {!forbidden && <Button variant="outline" size="sm" onClick={retry}>Try again</Button>}
  </div>
}

function DecisionDialog({ row, task, decision, onClose, onSaved }: {
  row: InboxTask
  task: InboxRequest["myTasks"][number]
  decision: 1 | 2
  onClose: () => void
  onSaved: () => void
}) {
  const id = useId()
  const [comment, setComment] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const rejecting = decision === 2

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (rejecting && !comment.trim()) { setError("Enter a reason for rejecting this request."); return }
    setBusy(true)
    setError("")
    try {
      await inboxApi.decide(row.companyId, row.requestId, task.id, decision, comment)
      toast.success(rejecting ? "Rejection recorded." : "Approval recorded.")
      onSaved()
    } catch (cause) {
      setError(cause instanceof HttpError && cause.status === 403 ? "You can no longer decide this task in the selected company."
        : cause instanceof Error ? cause.message : "Unable to record the decision.")
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title={rejecting ? "Reject approval request" : "Approve task"} size="sm"
    description={rejecting ? "Rejection ends the request and closes its unfinished tasks." : "Approval records your decision for this level."}
    onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={confirm}>
      <FormField label={rejecting ? "Rejection reason" : "Comment"} htmlFor={id} required={rejecting}>
        <Textarea id={id} rows={3} required={rejecting} maxLength={1000} disabled={busy} value={comment}
          onChange={event => setComment(event.target.value)} />
      </FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Back</Button>
        <Button type="submit" variant={rejecting ? "destructive" : "default"} disabled={busy}>
          {busy ? "Recording…" : rejecting ? "Confirm rejection" : "Confirm approval"}
        </Button>
      </DialogActions>
    </form>
  </Dialog>
}

function RequestDetails({ row, onClose }: { row: InboxTask; onClose: () => void }) {
  const client = useQueryClient()
  const writeCompany = useWriteCompanyId()
  const [decision, setDecision] = useState<{ task: InboxRequest["myTasks"][number]; value: 1 | 2 }>()
  const detail = useQuery({
    queryKey: [...queryRoot, "request", row.companyId, row.requestId],
    queryFn: ({ signal }) => inboxApi.details(row.companyId, row.requestId, signal),
    retry: false,
  })

  if (decision) return <DecisionDialog row={row} task={decision.task} decision={decision.value}
    onClose={() => setDecision(undefined)} onSaved={() => {
      void client.invalidateQueries({ queryKey: queryRoot })
      setDecision(undefined)
    }} />

  const data = detail.data
  const progress = data?.progress
  const approvers = new Map(data?.approvers.map(item => [item.id, item.name]))
  return <Dialog title={data?.workflowName ?? "Approval request"} onClose={onClose} size="lg">
    {detail.isPending && <LoadingState className="p-0">Loading request…</LoadingState>}
    {detail.error && <InboxError error={detail.error} retry={() => { void detail.refetch() }} />}
    {data && progress && <div className="space-y-5">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Applicant</dt><dd>{data.applicant.name}{data.applicant.code && " · " + data.applicant.code}</dd></div>
        <div><dt className="text-muted-foreground">Application</dt><dd>{data.applicationTypeName}</dd></div>
        <div><dt className="text-muted-foreground">Submitted</dt><dd>{showTime(progress.submittedAtUtc)}</dd></div>
        <div><dt className="text-muted-foreground">Status</dt><dd><Badge variant="muted">{requestStatus[progress.request.status]}</Badge></dd></div>
        <div><dt className="text-muted-foreground">Source reference</dt><dd className="break-all">{data.sourceRecordId}</dd></div>
        <div><dt className="text-muted-foreground">Workflow</dt><dd>Version {progress.request.workflowVersion} · {modes[progress.approvalMode]}</dd></div>
        {progress.completedAtUtc && <div><dt className="text-muted-foreground">Completed</dt><dd>{showTime(progress.completedAtUtc)}</dd></div>}
      </dl>
      {progress.isBlocked && <Alert>This request is pending because a required approver is unavailable.</Alert>}
      <section aria-label="Approval progress">
        <h3 className="text-base mb-2 font-medium">Approval progress</h3>
        <ol className="space-y-2">
          {progress.levels.map(level => <li key={level.levelNumber} className="rounded-lg border border-border p-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="font-medium">Level {level.levelNumber} · {level.name}</span>
              <Badge variant="muted">{level.isBlocked ? "Blocked" : levelStatus[level.status]}</Badge>
            </div>
            <p className="text-muted-foreground">{completionRules[level.completionRule]}</p>
            <ul className="mt-2 space-y-1">
              {level.tasks.map(task => <li key={task.taskId} className="flex flex-wrap justify-between gap-1">
                <span>{approvers.get(task.approverEmployeeId) ?? "Unavailable employment"}</span>
                <span className="text-muted-foreground">{task.isUnavailable ? "Unavailable" : taskStatus[task.status]}</span>
              </li>)}
            </ul>
          </li>)}
        </ol>
      </section>
      <section aria-label="Your tasks" className="space-y-2">
        <h3 className="text-base font-medium">Your tasks</h3>
        {data.myTasks.map(task => {
          const level = progress.levels.find(item => item.tasks.some(entry => entry.taskId === task.id))
          return <div key={task.id} className="space-y-1 text-sm">
            <p>{level?.name} · {taskStatus[task.status]}{task.decisionAtUtc && " · " + showTime(task.decisionAtUtc)}</p>
            {task.comment && <p className="whitespace-pre-wrap break-words text-muted-foreground">{task.comment}</p>}
            {task.status === 2 && (data.canDecide && writeCompany === row.companyId ?
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => setDecision({ task, value: 1 })}>Approve {level?.name}</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setDecision({ task, value: 2 })}>Reject {level?.name}</Button>
              </div> : <p className="text-muted-foreground">{data.canDecide
                ? "Choose this task’s company for changes in the company selector."
                : "You have read access to this task."}</p>)}
          </div>
        })}
      </section>
      <section aria-label="Audit timeline" className="space-y-2">
        <h3 className="text-base font-medium">Audit timeline</h3>
        {data.timeline.length ? <ol className="divide-y divide-border text-sm">
          {data.timeline.map(event => <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2">
            <span>{eventLabels[event.eventType] ?? event.eventType}{event.levelNumber && " · Level " + event.levelNumber}</span>
            <time className="text-muted-foreground" dateTime={event.occurredAtUtc}>{showTime(event.occurredAtUtc)}</time>
          </li>)}
        </ol> : <p className="text-sm text-muted-foreground">No audit events recorded.</p>}
      </section>
    </div>}
  </Dialog>
}

function Inbox({ companyIds }: { companyIds: string[] }) {
  const [history, setHistory] = useState(false)
  const [offset, setOffset] = useState(0)
  const [open, setOpen] = useState<InboxTask>()
  const { data: companies } = useCompanies()
  const names = new Map(companies?.map(company => [company.id, company.displayName]))
  const list = useQuery({
    queryKey: [...queryRoot, "list", [...companyIds].sort(), history, offset],
    queryFn: ({ signal }) => inboxApi.list(history, offset, pageSize, signal),
    retry: false,
  })

  function selectHistory(value: boolean) {
    setHistory(value)
    setOffset(0)
  }

  return <div className="space-y-6">
    <PageHeader title={title} description="Review your assigned approval tasks and past decisions." />
    <DirectorySurface title={history ? "Decision history" : "Pending tasks"}
      toolbar={<SegmentedControl label="Task view" value={history ? "history" : "pending"}
        onChange={value => selectHistory(value === "history")}
        options={[{ value: "pending", label: "Pending" }, { value: "history", label: "History" }]} />}
      footer={(offset > 0 || list.data?.hasMore) && <Pager canPrevious={offset > 0} canNext={!!list.data?.hasMore}
        onPrevious={() => setOffset(value => value - pageSize)} onNext={() => setOffset(value => value + pageSize)} />}>
      {list.isPending ? <LoadingState rows={3} className="p-5">Loading approval tasks…</LoadingState>
        : list.error ? <div className="p-5"><InboxError error={list.error} retry={() => { void list.refetch() }} /></div>
        : list.data.items.length ? <DirectoryRows label={history ? "Decision history" : "Pending approval tasks"} rows={list.data.items}
          columns={[
            { key: "workflow", label: "Request", primary: true, cell: row => <div>
              <p className="font-medium">{row.workflowName}</p>
              <p className="text-xs text-muted-foreground">{row.applicationTypeName} · Version {row.workflowVersion}</p>
            </div> },
            { key: "company", label: "Company", cell: row => names.get(row.companyId) ?? "Selected company" },
            { key: "level", label: "Level", cell: row => "Level " + row.levelNumber + " · " + row.levelName },
            { key: "status", label: "Status", width: "6rem", cell: row => <Badge variant="muted">{taskStatus[row.status]}</Badge> },
            { key: "time", label: history ? "Decided" : "Submitted", width: "11rem", cell: row => showTime(row.decisionAtUtc ?? row.submittedAtUtc) },
            { key: "actions", label: "Actions", width: "4rem", actions: true, cell: row =>
              <DirectoryActions label={row.workflowName} onView={() => setOpen(row)} actions={[]} /> },
          ]} />
          : <EmptyState icon={<ListTree />} title={history ? "No decisions recorded" : "No pending approval tasks"} />}
    </DirectorySurface>
    {open && <RequestDetails row={open} onClose={() => setOpen(undefined)} />}
  </div>
}

export default function MyApprovalInboxPage() {
  const companies = useCompanyIds()
  const generation = useCompanyGeneration()
  return companies.length > 0 ? <Inbox key={generation} companyIds={companies} /> : <div className="space-y-6">
    <PageHeader title={title} />
    <Alert>Select a company to see your approval tasks.</Alert>
  </div>
}
