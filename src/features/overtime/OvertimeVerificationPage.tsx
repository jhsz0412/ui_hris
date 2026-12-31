import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { Pager } from "@/components/ui/pager"
import { EmptyState } from "@/components/ui/empty-state"
import { useRef, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { verificationApi, verificationOutcomes, type VerificationDetail, type VerificationInput } from "./verification-api"
import { OvertimeCompensationPanel, PayrollHandoffExport } from "./OvertimeCompensationPanel"

const status = (outcome: number | null) => outcome === null ? "Awaiting verification" : verificationOutcomes[outcome]
const time = (value: string) => value.slice(0, 16).replace("T", " ")

export default function OvertimeVerificationPage() {
  const companies = useCompanyIds()
  const company = companies.length === 1 ? companies[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const manage = usePermission("overtime.verification.manage")
  const review = usePermission("overtime.verification.review")
  return <div className="space-y-6">
    <PageHeader title="Overtime Verification" description="Compare authorized overtime with actual work and review exceptions." />
    {company ? <VerificationWorkspace key={`${company}:${generation}`} company={company} manage={manage && company === writable}
      review={review && company === writable} /> : <Alert>Select one company to review overtime verification.</Alert>}
  </div>
}

function VerificationWorkspace({ company, manage, review }: { company: string; manage: boolean; review: boolean }) {
  const client = useQueryClient()
  const [params] = useSearchParams()
  const key = ["overtime", company, "verification"]
  const [selection, setSelection] = useState<string | null | undefined>(params.get("record") ?? undefined)
  const [editing, setEditing] = useState<"record" | "resolve">()
  const [employee, setEmployee] = useState(params.get("employee") ?? "")
  const [view, setView] = useState(params.get("view") ?? "")
  const [from, setFrom] = useState(params.get("from") ?? "")
  const [to, setTo] = useState(params.get("to") ?? "")
  const [offset, setOffset] = useState(0)
  const filters = new URLSearchParams({ offset: String(offset) })
  if (from) filters.set("from", from)
  if (to) filters.set("to", to)
  if (employee) filters.set("employee", employee)
  if (view) filters.set("view", view)
  const list = useQuery({ queryKey: [...key, "queue", filters.toString()], queryFn: ({ signal }) => verificationApi.queue(company, filters, signal) })
  const detail = useQuery({ queryKey: [...key, "record", selection], enabled: !!selection,
    queryFn: ({ signal }) => verificationApi.detail(company, selection!, signal) })

  async function updated(id: string) {
    await client.invalidateQueries({ queryKey: key })
    setSelection(id)
    setEditing(undefined)
  }

  return <>
    <DirectorySurface title="Verification queue" toolbar={<div className="flex flex-wrap items-end gap-2">
      <FormField label="From">
        <Input type="date" value={from} onChange={e => { setFrom(e.target.value); setOffset(0) }} />
      </FormField>
      <FormField label="To"><Input type="date" value={to} onChange={e => { setTo(e.target.value); setOffset(0) }} /></FormField>
      <FormField label="Status">
        <Select value={view} onChange={e => { setView(e.target.value); setOffset(0) }}>
        <option value="">All statuses</option><option value="pending">Awaiting verification</option><option value="review">Requires review</option>
        <option value="payroll">Pending Payroll handoff</option><option value="reconciliation">CTO reconciliation</option>
      </Select>
      </FormField>
      {employee && <Button variant="outline" onClick={() => { setEmployee(""); setOffset(0) }}>Clear employment filter</Button>}
      {manage && <Button onClick={() => { setSelection(null); setEditing("record") }}>Record unapproved actual work</Button>}
      <PayrollHandoffExport company={company} />
    </div>}>
      {list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} /> : list.isPending ? <LoadingState rows={3}>Loading verification queue…</LoadingState>
        : list.data.length ? <DirectoryRows label="Overtime verification queue" rows={list.data} columns={[
          { key: "employee", label: "Employment", primary: true, cell: row => row.employeeName },
          { key: "date", label: "Work date", cell: row => row.workDate },
          { key: "status", label: "Status", cell: row => status(row.outcome) },
          { key: "approved", label: "Approved minutes", cell: row => row.approvedMinutes },
          { key: "verified", label: "Verified minutes", cell: row => row.verifiedMinutes },
          { key: "open", label: "Action", actions: true, cell: row => <Button variant="outline" onClick={() => setSelection(row.id)}>Review</Button> },
        ]} /> : <div className="p-4"><EmptyState title="No matching overtime records." /></div>}
      {(offset > 0 || list.data?.length === 50) && <Pager className="border-t border-border p-4" canPrevious={offset > 0} canNext={list.data?.length === 50}
        onPrevious={() => setOffset(x => x - 50)} onNext={() => setOffset(x => x + 50)} />}
    </DirectorySurface>
    {selection !== undefined && <Dialog title="Actual overtime verification" size="lg" onClose={() => { setSelection(undefined); setEditing(undefined) }}>
      {selection && detail.error ? <ErrorState className="p-4" message={detail.error.message} onRetry={() => void detail.refetch()} />
        : selection && detail.isPending ? <LoadingState className="p-0">Loading verification…</LoadingState>
          : editing ? <VerificationForm company={company} detail={detail.data} resolve={editing === "resolve"} updated={updated} />
            : detail.data && <VerificationHistory company={company} detail={detail.data} manage={manage} review={review}
              edit={setEditing} updated={updated} />}
    </Dialog>}
  </>
}

function VerificationHistory({ company, detail, manage, review, edit, updated }: {
  company: string; detail: VerificationDetail; manage: boolean; review: boolean; edit: (mode: "record" | "resolve") => void;
  updated: (id: string) => Promise<void>
}) {
  const latest = detail.history.at(-1)
  const operation = useRef<{ key: string; id: string } | null>(null)
  const reopen = useMutation({ mutationFn: async (remarks: string) => {
    const key = `${latest!.version}:${remarks}`
    if (operation.current?.key !== key) operation.current = { key, id: crypto.randomUUID() }
    await verificationApi.reopen(company, detail.record.id, { version: latest!.version, operationId: operation.current.id, remarks })
    await updated(detail.record.id)
  } })
  return <div className="space-y-4 text-sm">
    <p>{detail.record.employeeName} · {detail.record.workDate}</p>
    <p>{detail.record.approvedMinutes} approved minutes · {detail.record.verifiedMinutes} verified minutes</p>
    {detail.authorization && <p>Authorized interval {time(detail.authorization.window.start)} to {time(detail.authorization.window.end)}</p>}
    {detail.plan && <ul className="space-y-1" aria-label="Scheduled shifts">{detail.plan.schedule.map(day => <li key={day.date}>
      {day.date} · {day.shift ?? day.holiday ?? (day.published ? "Rest day" : "Unpublished")}
      {day.startsAt && day.endsAt && ` · ${time(day.startsAt)} to ${time(day.endsAt)}`}
    </li>)}</ul>}
    {detail.history.length > 0 && <ol className="space-y-2" aria-label="Verification history">{detail.history.map(entry => <li key={entry.version} className="rounded-lg border p-3">
      <p className="font-medium">{status(entry.record.outcome)} · {new Date(entry.recordedAt).toLocaleString()}</p>
      {entry.snapshot.actual && <p>{time(entry.snapshot.actual.start)} to {time(entry.snapshot.actual.end)} · {entry.snapshot.actualMinutes} actual minutes</p>}
      <p className="whitespace-pre-wrap">{entry.remarks}</p>
      {entry.snapshot.reviewIssues.map(issue => <p key={issue} className="text-muted-foreground">{issue}</p>)}
    </li>)}</ol>}
    <div className="flex flex-wrap gap-2">
      {manage && (!latest || latest.record.outcome === 3) && <Button onClick={() => edit("record")}>Record actual overtime</Button>}
      {review && latest?.record.outcome === 3 && <Button onClick={() => edit("resolve")}>Resolve review</Button>}
    </div>
    {review && latest && latest.record.outcome !== 3 && <form className="space-y-2" onSubmit={e => {
      e.preventDefault()
      reopen.mutate(String(new FormData(e.currentTarget).get("remarks")))
    }}>
      {reopen.error && <Alert variant="destructive">{reopen.error.message}</Alert>}
      <FormField label="Reopening reason"><Input name="remarks" required maxLength={1000} /></FormField>
      <Button variant="outline" type="submit" disabled={reopen.isPending}>Reopen verification</Button>
    </form>}
    {latest && <OvertimeCompensationPanel company={company} verification={latest} />}
  </div>
}

function VerificationForm({ company, detail, resolve, updated }: {
  company: string; detail?: VerificationDetail; resolve: boolean; updated: (id: string) => Promise<void>
}) {
  const latest = detail?.history.at(-1)
  const [id] = useState(() => detail?.record.id ?? crypto.randomUUID())
  const [employee, setEmployee] = useState(detail?.record.employeeId ?? "")
  const [date, setDate] = useState(detail?.record.workDate ?? "")
  const [notPerformed, setNotPerformed] = useState(false)
  const operation = useRef<{ key: string; id: string } | null>(null)
  const options = useQuery({ queryKey: ["overtime", company, "verification-options"], enabled: !detail,
    queryFn: ({ signal }) => verificationApi.options(company, signal) })
  const punches = useQuery({ queryKey: ["overtime", company, "punches", employee, date], enabled: !!employee && !!date,
    queryFn: ({ signal }) => verificationApi.punches(company, employee, date, signal) })
  const documents = useQuery({ queryKey: ["overtime", company, "verification-documents", employee], enabled: !!employee, retry: false,
    queryFn: ({ signal }) => verificationApi.documents(company, employee, signal) })
  const save = useMutation({ mutationFn: async (input: Omit<VerificationInput, "operationId">) => {
    const key = JSON.stringify(input)
    if (operation.current?.key !== key) operation.current = { key, id: crypto.randomUUID() }
    await verificationApi.record(company, id, { ...input, operationId: operation.current.id }, resolve)
    await updated(id)
  } })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const string = (key: string) => String(fields.get(key) ?? "")
    save.mutate({
      employeeId: employee, workDate: date, version: latest?.version ?? 0,
      notPerformed, sendToReview: !detail || fields.has("review"), remarks: string("remarks"),
      start: notPerformed ? null : string("start"), end: notPerformed ? null : string("end"), unpaidBreakMinutes: Number(string("break")),
      punches: (punches.data ?? []).filter(x => fields.getAll("punches").includes(JSON.stringify(x.reference))).map(x => x.reference),
      documents: (documents.data ?? []).filter(x => fields.getAll("documents").includes(x.versionId))
        .map(({ documentId, versionId }) => ({ documentId, versionId })),
    })
  }

  return <form className="space-y-4 text-sm" onSubmit={submit}>
    {(save.error || options.error) && <Alert variant="destructive">{(save.error ?? options.error)?.message}</Alert>}
    <fieldset className="space-y-3" disabled={save.isPending}>
      {!detail ? <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Employment">
          <Select required value={employee} onChange={e => setEmployee(e.target.value)}>
          <option value="">Select employment</option>{options.data?.map(x => <option key={x.id} value={x.id}>{x.name} · {x.number}</option>)}
        </Select>
        </FormField>
        <FormField label="Target work date">
          <Input type="date" required value={date} onChange={e => setDate(e.target.value)} />
        </FormField>
      </div> : <p>{detail.record.employeeName} · {date} · {detail.record.approvedMinutes} approved minutes</p>}
      {!!detail?.authorization && <label className="flex items-center gap-2"><Checkbox checked={notPerformed}
        onChange={e => setNotPerformed(e.target.checked)} /> Work was not performed</label>}
      {!notPerformed && <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Actual start (company local time)">
          <Input type="datetime-local" name="start" required defaultValue={latest?.snapshot.actual?.start.slice(0, 16)} />
        </FormField>
        <FormField label="Actual end (company local time)">
          <Input type="datetime-local" name="end" required defaultValue={latest?.snapshot.actual?.end.slice(0, 16)} />
        </FormField>
        <FormField label="Actual unpaid break minutes">
          <Input type="number" name="break" required min={0} max={1439} defaultValue={latest?.snapshot.breakMinutes ?? 0} />
        </FormField>
      </div>}
      {detail && !resolve && <label className="flex items-center gap-2"><Checkbox name="review" /> Send for independent review</label>}
      <FormField label="Verification remarks">
        <Textarea
        name="remarks" required maxLength={1000} />
      </FormField>
      {punches.data?.length ? <fieldset className="space-y-1"><legend className="font-medium">Raw attendance evidence</legend>
        {punches.data.map(x => <label key={JSON.stringify(x.reference)} className="flex items-center gap-2">
          <Checkbox name="punches" value={JSON.stringify(x.reference)} defaultChecked={latest?.snapshot.punches.some(y => JSON.stringify(y) === JSON.stringify(x.reference))} />
          <time dateTime={x.occurredAt}>{new Date(x.occurredAt).toLocaleString()}</time> · {x.state}
        </label>)}
      </fieldset> : employee && date && !punches.isFetching && <p className="text-muted-foreground">No authorized raw attendance evidence is available. Enter actual times manually.</p>}
      {!!documents.data?.length && <fieldset className="space-y-1"><legend className="font-medium">Employee Files evidence</legend>
        {documents.data.map(x => <label key={x.versionId} className="flex items-center gap-2">
          <Checkbox name="documents" value={x.versionId} defaultChecked={latest?.snapshot.documents.some(y => y.versionId === x.versionId)} />{x.name}
        </label>)}
      </fieldset>}
    </fieldset>
    <Button type="submit" disabled={save.isPending}>{resolve ? "Record independent review" : "Save verification"}</Button>
  </form>
}
