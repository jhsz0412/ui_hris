import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Pager } from "@/components/ui/pager"
import { useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
import { CalendarDays } from "lucide-react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { attendanceApplications } from "@/features/timekeeping/attendance-applications-api"
import { applicationsApi, dayPortionLabel, saveLeaveAttachment, type Application, type ApplicationDetails, type Attachment } from "./leave-application-api"
import { LeaveApplicationHistory, LeaveApprovalLevels } from "./LeaveApplicationHistory"
import { LeaveCoveredTimes } from "./LeaveCoveredTimes"
import LeaveDraftForm from "./LeaveDraftForm"
import { SelfLeaveBalances } from "./MyLeaveBalancesPage"
import { useLeaveCompany } from "./use-leave-company"

const pageSize = 100
const rootKey = (company: string) => ["leave-applications", company]
const detailKey = (company: string, id: string) => [...rootKey(company), "detail", id]
const awaitingApproval = (status?: string) => status === "SubmissionPending" || status === "Pending"
const statusLabel = (status: string) => status === "SubmissionPending" ? "Routing pending" : status

function Details({ company, id, canWrite, canCancel, close, onEdit, onCopy }: {
  company: string; id: string; canWrite: boolean; canCancel: boolean; close: () => void
  onEdit: (details: ApplicationDetails) => void; onCopy: (details: ApplicationDetails) => void
}) {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [confirm, setConfirm] = useState<"delete" | "submit" | "cancel">()
  const [confirmFile, setConfirmFile] = useState<Attachment>()
  const fileInput = useRef<HTMLInputElement>(null)
  const data = useQuery<ApplicationDetails>({ queryKey: detailKey(company, id), retry: false,
    refetchInterval: query => awaitingApproval(query.state.data?.application.status) ? 5000 : false,
    queryFn: ({ signal }) => applicationsApi.details(company, id, signal) })
  const status = data.data?.application.status
  const progress = useQuery({ queryKey: [...detailKey(company, id), "approval", status], retry: false,
    enabled: !!status && status !== "Draft", refetchInterval: awaitingApproval(status) ? 5000 : false,
    queryFn: ({ signal }) => applicationsApi.progress(company, id, signal) })

  async function act(work: () => Promise<void>) {
    setBusy(true)
    setError("")
    try { await work() }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to change this draft.") }
    finally { setBusy(false) }
  }

  async function download(file: Attachment) {
    saveLeaveAttachment(await applicationsApi.download(company, id, file), file.fileName)
  }

  const detail = data.data
  const draft = canWrite && detail?.application.status === "Draft"
  const canCopy = canWrite && (status === "Rejected" || status === "Cancelled")
  const pendingCancellation = canCancel && detail?.isApplicant && awaitingApproval(status) && progress.data?.status === "Pending"
  const confirmedCancellation = progress.data?.status === "Cancelled" && awaitingApproval(status)
  return <Dialog title={detail?.application.leaveTypeName ?? "Leave application"} size="lg" onClose={() => { if (!busy) close() }}>
    {data.isPending ? <LoadingState className="p-0">Loading application…</LoadingState> : data.error ? <ErrorState className="p-4" message={data.error.message} onRetry={() => void data.refetch()} />
      : detail && <div className="space-y-4">
        <p>{detail.application.startDate} to {detail.application.endDate} · {detail.application.totalDays} days · {statusLabel(detail.application.status)}</p>
        {detail.submissionError && <Alert variant="destructive">{detail.submissionError}</Alert>}
        {status === "SubmissionPending" && <Alert>Your submission is saved and approval routing is being retried.</Alert>}
        {progress.error && <Alert variant="destructive">{progress.error.message}</Alert>}
        {progress.data && <LeaveApprovalLevels progress={progress.data} />}
        {confirmedCancellation && <Alert>Approval was cancelled. Leave will update the application and balance when it receives the outcome.</Alert>}
        {detail.originalApplicationId && <p className="text-sm text-muted-foreground">Copied from a previous application.</p>}
        <section aria-label="Reason"><h3 className="text-base font-medium">Reason</h3><p className="whitespace-pre-wrap break-words">{detail.reason}</p></section>
        <section aria-label="Daily calculation"><h3 className="text-base font-medium">Daily calculation</h3>
          <ul className="text-sm">{detail.days.map(day => <li key={day.date}>{day.date} · {dayPortionLabel[day.portion]} · {day.days}
            <LeaveCoveredTimes day={day} />
          </li>)}</ul>
        </section>
        <section aria-label="Attachments" className="space-y-2">
          <h3 className="text-base font-medium">Attachments</h3>
          {detail.attachments.length ? <ul className="space-y-2">{detail.attachments.map(file => <li key={file.id} className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { void act(() => download(file)) }}>{file.fileName}</Button>
            {draft && <Button type="button" variant="ghost" size="sm" disabled={busy} aria-label={`Remove ${file.fileName}`}
              onClick={() => { setConfirm(undefined); setConfirmFile(file) }}>Remove</Button>}
          </li>)}</ul> : <p className="text-sm text-muted-foreground">No attachments.</p>}
          {draft && detail.attachments.length < 3 && <>
            <input type="file" ref={fileInput} className="hidden" accept=".pdf,.jpg,.jpeg,.png,.docx" onChange={event => {
              const file = event.target.files?.[0]
              event.target.value = ""
              if (file) void act(async () => {
                if (file.size > 5 * 1024 * 1024) throw new Error("Attachments can be at most 5 MB.")
                const result = await applicationsApi.upload(company, id, detail.rowVersion, file)
                client.setQueryData(detailKey(company, id), result)
              })
            }} />
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => fileInput.current?.click()}>Add attachment</Button>
          </>}
        </section>
        <LeaveApplicationHistory history={detail.history} />
        {error && <Alert variant="destructive">{error}</Alert>}
        {confirm || confirmFile ? <div className="space-y-3">
          <p>{confirmFile ? `Remove ${confirmFile.fileName}?` : confirm === "submit" ? "Submit this application for approval?"
            : confirm === "cancel" ? "Cancel this pending leave application?" : "Delete this draft and its attachments?"}</p>
          <DialogActions>
            <Button variant="outline" disabled={busy} onClick={() => { setConfirm(undefined); setConfirmFile(undefined) }}>Back</Button>
            <Button variant={confirm === "submit" ? "default" : "destructive"} disabled={busy} onClick={() => { void act(async () => {
              if (confirmFile) {
                const result = await applicationsApi.removeFile(company, id, confirmFile.id, detail.rowVersion)
                client.setQueryData(detailKey(company, id), result)
                setConfirmFile(undefined)
              } else if (confirm === "submit") {
                const result = await applicationsApi.submit(company, id, detail.rowVersion)
                client.setQueryData(detailKey(company, id), result)
                void client.invalidateQueries({ queryKey: [...rootKey(company), "list"] })
                void client.invalidateQueries({ queryKey: ["leave-balances", company] })
                setConfirm(undefined)
              } else if (confirm === "cancel") {
                const result = await applicationsApi.cancel(company, id)
                client.setQueryData(detailKey(company, id), result)
                void client.invalidateQueries({ queryKey: detailKey(company, id) })
                void client.invalidateQueries({ queryKey: [...rootKey(company), "list"] })
                void client.invalidateQueries({ queryKey: ["leave-balances", company] })
                setConfirm(undefined)
              } else {
                await applicationsApi.discard(company, id, detail.rowVersion)
                void client.invalidateQueries({ queryKey: [...rootKey(company), "list"] })
                close()
              }
            }) }}>{confirm === "submit" ? "Submit application" : confirm === "cancel" ? "Confirm cancellation" : "Delete"}</Button>
          </DialogActions>
        </div> : <div className="flex justify-end gap-2">
          {draft && <>
            <Button variant="outline" disabled={busy} onClick={() => setConfirm("delete")}>Delete draft</Button>
            <Button variant="outline" disabled={busy} onClick={() => onEdit(detail)}>Edit draft</Button>
            <Button disabled={busy} onClick={() => setConfirm("submit")}>Submit for approval</Button>
          </>}
          {pendingCancellation && <Button variant="outline" disabled={busy} onClick={() => setConfirm("cancel")}>Cancel leave</Button>}
          {canCopy && <Button disabled={busy} onClick={() => onCopy(detail)}>Copy to new draft</Button>}
        </div>}
      </div>}
  </Dialog>
}

function CompanyLeave({ company, generation, canWrite, canCancel, canReadBalances }: {
  company: string; generation: number; canWrite: boolean; canCancel: boolean; canReadBalances: boolean
}) {
  const client = useQueryClient()
  const [parameters] = useSearchParams()
  const [offset, setOffset] = useState(0)
  const [opened, setOpened] = useState<string>()
  const [editing, setEditing] = useState<{ existing?: ApplicationDetails; copyFrom?: ApplicationDetails; cto?: { typeId: string; periodId: string } }>()
  const ctoAccounts = useQuery({ queryKey: ["attendance-cto", company], retry: false,
    enabled: !!(editing?.cto || editing?.existing?.ctoOnly || editing?.copyFrom?.ctoOnly),
    queryFn: ({ signal }) => attendanceApplications.cto(company, signal) })
  const list = useQuery<Application[]>({ queryKey: [...rootKey(company), "list", offset], retry: false,
    refetchInterval: query => query.state.data?.some(row => awaitingApproval(row.status)) ? 10000 : false,
    queryFn: ({ signal }) => applicationsApi.list(company, offset, signal) })
  const options = useQuery({ queryKey: [...rootKey(company), "options"], retry: false,
    queryFn: ({ signal }) => applicationsApi.options(company, signal) })
  const canCreate = canWrite && !!(options.data?.employeeId || options.data?.employees.length)
  const ctoType = parameters.get("cto")
  const ctoPeriod = parameters.get("period")
  return <>
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    {canWrite && options.data && !canCreate && <Alert>Your account needs an active company employment to create a draft.</Alert>}
    <DirectorySurface title="Leave applications" toolbar={canCreate && <div className="flex gap-2">
      {ctoType && ctoPeriod && options.data?.employeeId && options.data.leaveTypes.some(type => type.id === ctoType) &&
        <Button onClick={() => setEditing({ cto: { typeId: ctoType, periodId: ctoPeriod } })}>New CTO draft</Button>}
      <Button variant={ctoType ? "outline" : "default"} onClick={() => setEditing({})}>New draft</Button>
    </div>}
      footer={(offset > 0 || list.data?.length === pageSize) && <Pager canPrevious={!!offset} canNext={list.data?.length === pageSize}
        onPrevious={() => setOffset(offset - pageSize)} onNext={() => setOffset(offset + pageSize)} />}>
      {list.isPending ? <LoadingState rows={3}>Loading leave applications…</LoadingState>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : !list.data.length ? <EmptyState icon={<CalendarDays />} title="No leave applications" />
        : <DirectoryRows label="Leave applications" rows={list.data} columns={[
          { key: "type", label: "Leave type", primary: true, cell: row => row.leaveTypeName },
          { key: "dates", label: "Dates", cell: row => `${row.startDate} to ${row.endDate}` },
          { key: "days", label: "Days", cell: row => row.totalDays },
          { key: "status", label: "Status", cell: row => statusLabel(row.status) },
          { key: "details", label: "Actions", actions: true, cell: row => <Button variant="outline" size="sm" onClick={() => setOpened(row.id)}>Details</Button> },
        ]} />}
    </DirectorySurface>
    {canReadBalances && options.data?.employeeId && <SelfLeaveBalances company={company} generation={generation} />}
    {!!options.data?.applicablePolicies?.length && <DirectorySurface title="Applicable leave policies">
      <ul className="divide-y divide-border">
        {options.data.applicablePolicies.map(policy => <li key={policy.id} className="space-y-1 p-4 text-sm">
          <h3 className="text-base font-semibold">{policy.name}</h3>
          {policy.description && <p>{policy.description}</p>}
          <p className="text-muted-foreground">{policy.isPaid ? "Paid" : "Unpaid"} · {[
            policy.settings.allowFullDay && "Full day", policy.settings.allowHalfDay && "Half day", policy.settings.allowHourly && "Hourly",
          ].filter(Boolean).join(", ")} · {policy.minimumNoticeDays} days' notice
            {policy.requiresAttachment && " · Attachment required"}
            {policy.maximumDaysPerRequest != null && ` · Up to ${policy.maximumDaysPerRequest} days per request`}
            {policy.settings.annualEntitlementDays != null && ` · ${policy.settings.annualEntitlementDays} days annual entitlement`}
          </p>
        </li>)}
      </ul>
    </DirectorySurface>}
    {opened && !editing && <Details company={company} id={opened} canWrite={canWrite && !!options.data} canCancel={canCancel}
      close={() => setOpened(undefined)} onEdit={existing => setEditing({ existing })} onCopy={copyFrom => setEditing({ copyFrom })} />}
    {editing && options.data && <LeaveDraftForm company={company} options={options.data} {...editing} ctoAccounts={ctoAccounts.data}
      onClose={() => setEditing(undefined)} onSaved={draft => {
        client.setQueryData(detailKey(company, draft.application.id), draft)
        void client.invalidateQueries({ queryKey: [...rootKey(company), "list"] })
        setOffset(0)
        setEditing(undefined)
        setOpened(draft.application.id)
      }} />}
  </>
}

export default function MyLeavePage() {
  const { company, writeCompany, generation } = useLeaveCompany()
  const manage = usePermission("leave.applications.manage")
  const cancel = usePermission("leave.applications.cancel")
  const canReadBalances = usePermission("leave.balances.read")
  return <div className="space-y-6">
    <PageHeader title="My Leave" description="Prepare leave drafts and review the calculated days." />
    {company ? <CompanyLeave key={`${company}/${generation}`} company={company} generation={generation} canWrite={manage && company === writeCompany}
      canCancel={cancel && company === writeCompany} canReadBalances={canReadBalances} />
      : <Alert>Select a company to view your leave applications.</Alert>}
  </div>
}
