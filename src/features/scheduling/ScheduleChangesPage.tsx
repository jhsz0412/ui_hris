import { FormField } from "@/components/ui/form-field"
import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { ReconciliationRows, ScheduleShiftDetails, ScheduleShiftSummary } from "./ScheduleDayRows"
import { BatchScheduleChangeForm } from "./BatchScheduleChangeForm"
import { changesApi, type ChangeInput, type ChangeOptions, type ChangePreview, type ScheduleChange } from "./scheduling-api"
import { useSchedulingCompany } from "./use-scheduling-company"

const queryKey = (company: string) => ["scheduling", company, "changes"]
const stateLabel = (value: string) => value.replace(/([a-z])([A-Z])/g, "$1 $2")

function ChangeForm({ company, hr, options, draft, close, saved }: {
  company: string; hr: boolean; options: ChangeOptions; draft?: ScheduleChange; close: () => void; saved: (id: string) => void
}) {
  const [employee, setEmployee] = useState(draft?.employeeId ?? options.employeeId ?? "")
  const [date, setDate] = useState(draft?.workDate ?? "")
  const [replacement, setReplacement] = useState(draft ? draft.proposedShiftRevisionId ?? "rest" : "")
  const [permission, setPermission] = useState(false)
  const [reason, setReason] = useState(draft?.reason ?? "")
  const [preview, setPreview] = useState<ChangePreview>()
  const [acknowledged, setAcknowledged] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const isRest = replacement === "rest"

  function payload(): ChangeInput {
    return { employeeId: employee || null, workDate: date,
      originalRevisionId: preview?.original.revisionId ?? "00000000-0000-0000-0000-000000000000",
      shiftRevisionId: isRest ? null : replacement, isRest, reason, rowVersion: draft?.rowVersion,
      authorizeHolidayWork: hr && !isRest && permission, acknowledgeReconciliation: hr && acknowledged }
  }

  async function run(save: boolean) {
    setBusy(true)
    setError("")
    try {
      if (save) saved((await changesApi.save(company, payload(), draft?.id, hr)).id)
      else {
        setAcknowledged(false)
        setPreview(await changesApi.preview(company, payload(), hr))
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to prepare schedule change.") }
    finally { setBusy(false) }
  }

  return <Dialog title={hr ? "Direct HR override" : draft ? "Edit schedule change" : "New schedule change"} size="lg"
    onClose={() => { if (!busy) close() }}>
    <form className="space-y-4" onSubmit={event => {
      event.preventDefault()
      if (preview && (!hr || !preview.requiresReconciliation || acknowledged)) void run(true)
    }}>
      {error && <Alert variant="destructive">{error}</Alert>}
      <fieldset className="space-y-3" disabled={busy}>
        {options.employees.length > 0 && <FormField label="Employment">
          <SearchableSelect value={employee} required disabled={!!draft}
          onValueChange={nextValue => { setEmployee(nextValue); setPreview(undefined) }} aria-label="Employment"
          placeholder="Select employment"
          options={options.employees.map(row => ({ value: row.id, label: `${row.name} · ${row.number}` }))} />
        </FormField>}
        <FormField label="Future work date">
          <Input type="date" required min={options.localToday} value={date}
          onChange={event => { setDate(event.target.value); setPreview(undefined) }} />
        </FormField>
        <FormField label="Replacement">
          <SearchableSelect required value={replacement}
          onValueChange={nextValue => { setReplacement(nextValue); setPreview(undefined) }} aria-label="Replacement"
          placeholder="Choose shift or rest"
          options={[
            { value: "rest", label: "Rest day" },
            ...options.shifts.map(row => ({ value: row.revisionId, label: `${row.code} · ${row.name}` })),
          ]} />
        </FormField>
        {hr && !isRest && <label className="flex gap-2"><Checkbox checked={permission}
          onChange={event => { setPermission(event.target.checked); setPreview(undefined) }} />Authorize work on a company holiday</label>}
        <FormField label="Reason">
          <Input required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} />
        </FormField>
        {preview && <>
          <div className="grid gap-2 sm:grid-cols-2">
            {([["Original schedule", preview.original], ["Proposed schedule", preview.proposed]] as const).map(([label, day]) =>
              <section key={label}>
                <h3 className="text-base font-medium">{label}</h3>
                {day.status === 2 ? <p>Rest day</p> : <>
                  <p><ScheduleShiftSummary day={day} /></p>
                  <ScheduleShiftDetails day={day} />
                </>}
              </section>)}
          </div>
          <ReconciliationRows items={preview.reconciliation} />
          {hr && preview.requiresReconciliation && <label className="flex gap-2">
            <Checkbox checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} />
            I reviewed the affected records and acknowledge that they require reconciliation.
          </label>}
        </>}
      </fieldset>
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={close}>Cancel</Button>
        <Button type="button" variant="outline" disabled={busy || !employee || !date || !replacement} onClick={() => { void run(false) }}>Preview change</Button>
        <Button type="submit" disabled={busy || !preview || !reason.trim() || (hr && preview.requiresReconciliation && !acknowledged)}>{hr ? "Apply override" : "Save draft"}</Button>
      </DialogActions>
    </form>
  </Dialog>
}

function ChangeDetail({ company, id, edit, close, manage, cancel, override }: {
  company: string; id: string; edit: (row: ScheduleChange) => void; close: () => void; manage: boolean; cancel: boolean; override: boolean
}) {
  const client = useQueryClient()
  const [action, setAction] = useState<"submit" | "cancel" | "dismiss-conflict">()
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const data = useQuery({ queryKey: [...queryKey(company), "detail", id], retry: false,
    queryFn: ({ signal }) => changesApi.detail(company, id, signal) })
  const row = data.data?.application

  async function confirm(event: FormEvent) {
    event.preventDefault()
    if (!row || !action) return
    setBusy(true)
    setError("")
    try {
      await changesApi.action(company, id, action, action === "cancel" ? undefined : { rowVersion: row.rowVersion, reason })
      setAction(undefined)
      await client.invalidateQueries({ queryKey: queryKey(company) })
      void client.invalidateQueries({ queryKey: ["scheduling", company, "mine"] })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to change the application.") }
    finally { setBusy(false) }
  }
  return <Dialog title="Schedule change details" onClose={() => { if (!busy) close() }}>
    {data.isPending ? <LoadingState className="p-0">Loading schedule change…</LoadingState> : data.error ? <ErrorState className="p-4" message={data.error.message} onRetry={() => void data.refetch()} />
      : row && <div className="space-y-4">
        <p>{row.workDate} · {stateLabel(row.approvalStatus)} · {stateLabel(row.applicationStatus)}</p>
        <p>{row.reason}</p>
        {!!row.lines?.length && <ul aria-label="Requested work dates" className="text-sm">
          {row.lines.map(line => <li key={line.workDate}>{line.workDate}{line.remarks && ` · ${line.remarks}`}</li>)}
        </ul>}
        {!!data.data?.evidence?.length && <ul aria-label="Supporting files" className="text-sm">
          {data.data.evidence.map(file => <li key={file.versionId}>{file.name}</li>)}
        </ul>}
        {row.conflict && <Alert variant="destructive">{row.conflict}</Alert>}
        <section aria-label="History"><h3 className="text-base font-medium">History</h3>
          <ol>{data.data?.history.map(event => <li key={event.id} className="text-sm">
            {event.event} · {new Date(event.occurredAtUtc).toLocaleString()}{event.details && <div>{event.details}</div>}
          </li>)}</ol>
        </section>
        {error && <Alert variant="destructive">{error}</Alert>}
        {action ? <form onSubmit={confirm} className="space-y-2">
          <p>{action === "submit" ? "Submit this change for approval?" : action === "cancel" ? "Cancel this approval request?"
            : "Dismiss this conflict and retain the current schedule?"}</p>
          {action === "dismiss-conflict" && <FormField label="Resolution reason">
            <Input maxLength={500} required value={reason} onChange={event => setReason(event.target.value)} />
          </FormField>}
          <DialogActions><Button variant="outline" type="button" disabled={busy} onClick={() => setAction(undefined)}>Back</Button>
            <Button type="submit" disabled={busy}>Confirm</Button></DialogActions>
        </form> : <div className="flex flex-wrap justify-end gap-2">
          {manage && row.approvalStatus === "Draft" && <>
            <Button variant="outline" onClick={() => edit({ ...row, evidence: data.data?.evidence })}>Edit draft</Button>
            <Button onClick={() => setAction("submit")}>Submit for approval</Button>
          </>}
          {cancel && row.canCancel && <Button variant="outline" onClick={() => setAction("cancel")}>Cancel request</Button>}
          {override && row.applicationStatus === "Conflict" && <Button variant="outline" onClick={() => setAction("dismiss-conflict")}>Dismiss conflict</Button>}
        </div>}
      </div>}
  </Dialog>
}

function CompanyChanges({ company, manage, cancel, override }: { company: string; manage: boolean; cancel: boolean; override: boolean }) {
  const [editor, setEditor] = useState<{ hr: boolean; draft?: ScheduleChange }>()
  const [opened, setOpened] = useState<string>()
  const client = useQueryClient()
  const list = useQuery<ScheduleChange[]>({ queryKey: [...queryKey(company), "list"], retry: false,
    queryFn: ({ signal }) => changesApi.list(company, signal), refetchInterval: query =>
      query.state.data?.some(row => row.approvalStatus === "Pending" || row.approvalStatus === "SubmissionPending") ? 10000 : false })
  const options = useQuery({ queryKey: [...queryKey(company), "options"], enabled: manage || override, retry: false,
    queryFn: ({ signal }) => changesApi.options(company, signal) })
  return <>
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    <DirectorySurface title="Schedule applications" toolbar={<div className="flex gap-2">
      {manage && options.data && <Button onClick={() => setEditor({ hr: false })}>New change</Button>}
      {override && options.data && <Button variant="outline" onClick={() => setEditor({ hr: true })}>Direct HR override</Button>}
    </div>}>
      {list.isPending ? <LoadingState rows={3}>Loading schedule changes…</LoadingState> : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : !list.data.length ? <div className="p-4"><EmptyState title="No schedule changes." /></div> : <DirectoryRows rows={list.data} label="Schedule changes" columns={[
          { key: "date", label: "Work date", primary: true, cell: row => row.workDate },
          { key: "approval", label: "Approval", cell: row => stateLabel(row.approvalStatus) },
          { key: "applied", label: "Schedule update", cell: row => stateLabel(row.applicationStatus) },
          { key: "detail", label: "Actions", actions: true, cell: row =>
            <Button size="sm" variant="outline" onClick={() => setOpened(row.id)}>Details</Button> },
        ]} />}
    </DirectorySurface>
    {opened && !editor && <ChangeDetail company={company} id={opened} close={() => setOpened(undefined)}
      manage={manage} cancel={cancel} override={override} edit={draft => setEditor({ hr: false, draft })} />}
    {editor && options.data && (() => {
      const Form = editor.hr ? ChangeForm : BatchScheduleChangeForm
      return <Form company={company} options={options.data} {...editor} close={() => setEditor(undefined)}
      saved={id => { setOpened(id); setEditor(undefined); void client.invalidateQueries({ queryKey: queryKey(company) });
        void client.invalidateQueries({ queryKey: ["scheduling", company, "mine"] }) }} />
    })()}
  </>
}

export default function ScheduleChangesPage() {
  const { company, writeCompany, generation } = useSchedulingCompany()
  const manage = usePermission("scheduling.changes.manage")
  const cancel = usePermission("scheduling.changes.cancel")
  const override = usePermission("scheduling.overrides.manage")
  return <div className="space-y-6">
    <PageHeader title="Change Schedule" description="Request replacement shifts or rest days for future work dates." />
    {company ? <CompanyChanges key={generation} company={company} manage={manage && writeCompany === company}
      cancel={cancel && writeCompany === company} override={override && writeCompany === company} />
      : <Alert>Select a company to view schedule changes.</Alert>}
  </div>
}
