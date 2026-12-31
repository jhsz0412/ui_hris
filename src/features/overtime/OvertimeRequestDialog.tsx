import { FormField } from "@/components/ui/form-field"
import { Textarea } from "@/components/ui/textarea"
import { useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { myOvertimeApi, overtimeApi, requestStates, workClasses, type OvertimeDraft, type OvertimePlan, type OvertimeRequest } from "./overtime-api"
import { MyOvertimeProgress } from "./MyOvertimeProgress"

function showTime(value: string | null) {
  return value?.slice(0, 16).replace("T", " ") ?? "—"
}

function ScheduleSummary({ plan }: { plan: OvertimePlan }) {
  return <div className="space-y-2 rounded-lg border p-3 text-sm">
    <p className="font-medium">{plan.requestedMinutes} requested minutes</p>
    <p>{plan.policyName ?? "No published policy"} · {plan.timeZone}</p>
    <ul className="space-y-1" aria-label="Overtime date segments">
      {plan.segments.map(segment => <li key={segment.date}>
        {segment.date} · {workClasses[segment.classification]} · {segment.minutes} minutes
      </li>)}
    </ul>
    <ul className="space-y-1 pt-2 text-muted-foreground" aria-label="Published schedule context">
      {plan.schedule.map(day => <li key={day.date}>
        {day.date} · {day.shift ?? workClasses[day.classification]}{day.holiday && ` · ${day.holiday}`}
        {day.startsAt && ` · ${showTime(day.startsAt)} to ${showTime(day.endsAt)}`}
        {!day.published && " · Unpublished"}
      </li>)}
    </ul>
  </div>
}

function useOperationId() {
  const ids = useRef(new Map<string, string>())
  return (key: string) => {
    const existing = ids.current.get(key)
    if (existing) return existing
    const id = crypto.randomUUID()
    ids.current.set(key, id)
    return id
  }
}

export function RequestEditor({ company, request, onSaved, self = false }: {
  company: string; request?: OvertimeRequest; onSaved: (id: string) => Promise<void>; self?: boolean
}) {
  const [id] = useState(() => request?.id ?? crypto.randomUUID())
  const [employee, setEmployee] = useState(request?.plan.employment.employeeId ?? "")
  const [workDate, setWorkDate] = useState(request?.workDate ?? "")
  const service = self ? myOvertimeApi : overtimeApi
  const form = useRef<HTMLFormElement>(null)
  const operationId = useOperationId()
  const scope = self ? "mine" : "requests"
  const employeeOptions = useQuery({ queryKey: ["overtime", company, scope, "employee-options"], enabled: !request,
    queryFn: ({ signal }) => service.employeeOptions(company, signal) })
  const target = employee || (self ? employeeOptions.data?.[0]?.id : undefined) || ""
  const context = useQuery({ queryKey: ["overtime", company, scope, "context", workDate], enabled: self && !!workDate,
    queryFn: ({ signal }) => myOvertimeApi.context(company, workDate, signal) })
  const evidence = useQuery({ queryKey: ["overtime", company, scope, "evidence", target], enabled: !!target, retry: false,
    queryFn: ({ signal }) => service.evidence(company, target, signal) })
  const preview = useMutation({ mutationFn: (draft: OvertimeDraft) => service.preview(company, request?.id ?? null, draft) })
  const save = useMutation({ mutationFn: async (draft: OvertimeDraft) => {
    const result = await service.saveDraft(company, id, { draft, version: request?.version ?? 0, operationId: operationId(JSON.stringify(draft)) })
    await onSaved(result.id)
  } })
  const busy = preview.isPending || save.isPending

  function draft(): OvertimeDraft {
    const data = new FormData(form.current!)
    const value = (key: string) => String(data.get(key) ?? "").trim()
    return {
      employeeId: target, workDate: value("workDate"), start: value("start"), end: value("end"),
      unpaidBreakMinutes: Number(value("break")), preferCto: data.has("preferCto"), reason: value("reason") || null,
      exceptionReason: value("exceptionReason") || request?.exceptionReason || null,
      evidence: evidence.data ? evidence.data.filter(x => data.getAll("evidence").includes(x.versionId))
        .map(({ documentId, versionId }) => ({ documentId, versionId })) : request?.evidence.length ? request.evidence : null,
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!busy) save.mutate(draft())
  }

  return <form ref={form} className="space-y-4 text-sm" onSubmit={submit}>
    {employeeOptions.error && <Alert variant="destructive">{employeeOptions.error.message}</Alert>}
    {(save.error || preview.error) && <Alert variant="destructive">{(save.error ?? preview.error)?.message}</Alert>}
    <fieldset className="space-y-4" disabled={busy}>
      {request ? <p>{request.plan.employment.name} · {request.plan.employment.employeeNumber}</p>
        : self ? <p>{employeeOptions.data?.[0]?.name ?? "Loading employment…"}</p>
        : <FormField label="Employment">
          <Select required value={employee} onChange={e => setEmployee(e.target.value)}>
          <option value="">Choose an employment</option>
          {employeeOptions.data?.map(x => <option value={x.id} key={x.id}>{x.name} · {x.number}</option>)}
        </Select>
        </FormField>}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Target work date">
          <Input name="workDate" type="date" required value={workDate}
          onChange={e => setWorkDate(e.target.value)} />
        </FormField>
        <FormField label="Unpaid break (minutes)">
          <Input name="break" type="number" min={0} max={1439} required
          defaultValue={request?.plan.unpaidBreakMinutes ?? 0} />
        </FormField>
        <FormField label="From (company local time)">
          <Input name="start" type="datetime-local" required
          defaultValue={request?.plan.window.start.slice(0, 16)} />
        </FormField>
        <FormField label="To (company local time)">
          <Input name="end" type="datetime-local" required
          defaultValue={request?.plan.window.end.slice(0, 16)} />
        </FormField>
      </div>
      {context.data && <div className="rounded-lg border p-3">
        <p>{context.data.policyName ?? "No published policy"} · {context.data.timeZone}</p>
        <ul>{context.data.schedule.map(day => <li key={day.date}>{day.date} · {day.shift ?? workClasses[day.classification]}
          {day.startsAt && ` · ${showTime(day.startsAt)} to ${showTime(day.endsAt)}`}</li>)}</ul>
      </div>}
      <label className="flex items-center gap-2"><Checkbox name="preferCto" defaultChecked={request?.plan.preferCto} /> Request CTO</label>
      <FormField label="Reason">
        <Textarea
        name="reason" maxLength={2000} defaultValue={request?.reason ?? ""} />
      </FormField>
      {preview.data?.canAuthorizeException && <FormField label="Authorized exception reason">
        <Textarea name="exceptionReason"
          maxLength={1000} defaultValue={request?.exceptionReason ?? ""} />
      </FormField>}
      {evidence.data?.length ? <fieldset className="space-y-1">
        <legend className="font-medium">Supporting attachments from Employee Files</legend>
        {evidence.data.map(x => <label key={x.versionId} className="flex items-center gap-2">
          <Checkbox name="evidence" value={x.versionId} defaultChecked={request?.evidence.some(y => y.versionId === x.versionId)} />{x.name}
        </label>)}
      </fieldset> : target && !evidence.isPending && <p className="text-muted-foreground">No authorized Employee Files attachments are available.</p>}
    </fieldset>
    {preview.data && <>
      <ScheduleSummary plan={preview.data.plan} />
      {preview.data.issues.length > 0 && <Alert><ul className="list-disc pl-5">
        {preview.data.issues.map(issue => <li key={issue.message}>
          {issue.message}{issue.canOverride && preview.data.canAuthorizeException && " An authorized exception reason may be provided."}
        </li>)}
      </ul></Alert>}
    </>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" disabled={busy || !target} onClick={() => {
        if (form.current?.reportValidity()) preview.mutate(draft())
      }}>Preview overtime</Button>
      <Button type="submit" disabled={busy || !target}>{save.isPending ? "Saving…" : "Save draft"}</Button>
    </div>
  </form>
}

export function RequestDetails({ company, request, manage, review = false, self = false, onEdit, onChanged }: {
  company: string; request: OvertimeRequest; manage: boolean; review?: boolean; self?: boolean;
  onEdit: () => void; onChanged: (id: string) => Promise<void>
}) {
  const [reviewAction, setReviewAction] = useState<"return" | "cancel" | "partial">()
  const operationId = useOperationId()
  const change = useMutation({ mutationFn: async (action: "submit" | "withdraw") => {
    await (self ? myOvertimeApi : overtimeApi).changeState(company, request.id, action, {
      operationId: operationId(`${request.version}:${action}`), version: request.version,
    })
    await onChanged(request.id)
  } })
  const draft = request.state === 0 || request.state === 3
  const pending = request.state === 1 || request.state === 2
  return <div className="space-y-4 text-sm">
    <div>
      <p className="font-medium">{request.plan.employment.name} · {request.plan.employment.employeeNumber}</p>
      <p>{request.workDate} · {requestStates[request.state]}</p>
      <p>{showTime(request.plan.window.start)} to {showTime(request.plan.window.end)} · {request.plan.unpaidBreakMinutes} minute break</p>
    </div>
    {request.reason && <p className="whitespace-pre-wrap">{request.reason}</p>}
    {request.plan.preferCto && <p>CTO requested</p>}
    {!self && request.approvalRequestId && <p>Centralized approval reference {request.approvalRequestId}</p>}
    {request.reviewTarget !== null && <p>Pending review action · {requestStates[request.reviewTarget]}</p>}
    {request.authorization && <p>{request.state === 4 || request.state === 7 ? "Authorized" : "Proposed authorization"} · {request.authorization.minutes} minutes · {showTime(request.authorization.window.start)} to {showTime(request.authorization.window.end)}</p>}
    {request.reviewReason && <p className="whitespace-pre-wrap">{request.reviewReason}</p>}
    {request.evidence.length > 0 && <p>{request.evidence.length} Employee Files attachment reference{request.evidence.length === 1 ? "" : "s"}</p>}
    <ScheduleSummary plan={request.plan} />
    {request.progress && <MyOvertimeProgress entry={request.progress} />}
    {request.exceptions.length > 0 && <Alert><p>Authorized exceptions</p><ul className="list-disc pl-5">
      {request.exceptions.map(message => <li key={message}>{message}</li>)}
    </ul>{request.exceptionReason && <p>{request.exceptionReason}</p>}</Alert>}
    <section aria-label="Request history">
      <h3 className="text-base font-medium">History</h3>
      <ol className="space-y-1 pt-1">{request.history.map(entry => <li key={entry.version}>
        {entry.action === "DraftSaved" ? "Draft saved" : entry.action} · <time dateTime={entry.occurredAt}>
          {new Date(entry.occurredAt).toLocaleString()}</time>
      </li>)}</ol>
    </section>
    {change.error && <Alert variant="destructive">{change.error.message}</Alert>}
    {manage && <div className="flex flex-wrap gap-2">
      {draft && <>
        <Button variant="outline" disabled={change.isPending} onClick={onEdit}>Edit draft</Button>
        <Button disabled={change.isPending} onClick={() => change.mutate("submit")}>Submit request</Button>
      </>}
      {(draft || pending && request.reviewTarget === null) && <Button variant="outline" disabled={change.isPending}
        onClick={() => change.mutate("withdraw")}>Withdraw request</Button>}
    </div>}
    {review && request.reviewTarget === null && (pending || request.state === 4) && <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {pending && <Button variant="outline" onClick={() => setReviewAction("return")}>Return for correction</Button>}
        {pending && request.allowsPartialApproval && <Button variant="outline" onClick={() => setReviewAction("partial")}>Propose partial approval</Button>}
        <Button variant="outline" onClick={() => setReviewAction("cancel")}>Cancel request</Button>
      </div>
      {reviewAction && <ReviewForm key={reviewAction} company={company} request={request} action={reviewAction}
        onDone={async () => { setReviewAction(undefined); await onChanged(request.id) }} />}
    </div>}
  </div>
}

function ReviewForm({ company, request, action, onDone }: {
  company: string; request: OvertimeRequest; action: "return" | "cancel" | "partial"; onDone: () => Promise<void>
}) {
  const operationId = useOperationId()
  const save = useMutation({ mutationFn: async (form: FormData) => {
    const reason = String(form.get("reason") ?? "").trim()
    const partial = action === "partial" ? {
      start: String(form.get("start")), end: String(form.get("end")), unpaidBreakMinutes: Number(form.get("break")),
    } : {}
    const operation = operationId(JSON.stringify({ version: request.version, action, reason, ...partial }))
    await overtimeApi.review(company, request.id, action, { version: request.version, operationId: operation, reason, ...partial })
    await onDone()
  } })
  return <form className="space-y-2 rounded-lg border p-3" onSubmit={event => {
    event.preventDefault()
    save.mutate(new FormData(event.currentTarget))
  }}>
    {save.error && <Alert variant="destructive">{save.error.message}</Alert>}
    {action === "partial" && <div className="grid gap-2 sm:grid-cols-2">
      <FormField label="Approved from">
        <Input name="start" type="datetime-local" required defaultValue={request.plan.window.start.slice(0, 16)} />
      </FormField>
      <FormField label="Approved to">
        <Input name="end" type="datetime-local" required defaultValue={request.plan.window.end.slice(0, 16)} />
      </FormField>
      <FormField label="Approved break minutes">
        <Input name="break" type="number" required min={0} max={request.plan.unpaidBreakMinutes}
        defaultValue={request.plan.unpaidBreakMinutes} />
      </FormField>
    </div>}
    <FormField label={action === "return" ? "Correction needed" : "Review reason"}>
      <Textarea name="reason" required maxLength={1000} />
    </FormField>
    <Button type="submit" disabled={save.isPending}>Confirm review action</Button>
  </form>
}
