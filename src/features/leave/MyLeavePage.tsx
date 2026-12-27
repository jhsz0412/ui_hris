import { useRef, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarDays } from "lucide-react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { applicationsApi, dayPortionLabel, type Application, type ApplicationDetails, type Attachment } from "./leave-application-api"
import LeaveDraftForm from "./LeaveDraftForm"
import { useLeaveCompany } from "./use-leave-company"

const pageSize = 100
const rootKey = (company: string) => ["leave-applications", company]
const detailKey = (company: string, id: string) => [...rootKey(company), "detail", id]
const awaitingApproval = (status?: string) => status === "SubmissionPending" || status === "Pending"
const statusLabel = (status: string) => status === "SubmissionPending" ? "Routing pending" : status

function Details({ company, id, canWrite, close, onEdit }: {
  company: string; id: string; canWrite: boolean; close: () => void; onEdit: (details: ApplicationDetails) => void
}) {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [confirm, setConfirm] = useState<"delete" | "submit">()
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
    const blob = await applicationsApi.download(company, id, file)
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = file.fileName
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const detail = data.data
  const draft = canWrite && detail?.application.status === "Draft"
  return <Dialog title={detail?.application.leaveTypeName ?? "Leave application"} size="lg" onClose={() => { if (!busy) close() }}>
    {data.isPending ? <p role="status">Loading application…</p> : data.error ? <Alert variant="destructive">{data.error.message}</Alert>
      : detail && <div className="space-y-4">
        <p>{detail.application.startDate} to {detail.application.endDate} · {detail.application.totalDays} days · {statusLabel(detail.application.status)}</p>
        {detail.submissionError && <Alert variant="destructive">{detail.submissionError}</Alert>}
        {status === "SubmissionPending" && <Alert>Your submission is saved and approval routing is being retried.</Alert>}
        {progress.error && <Alert variant="destructive">{progress.error.message}</Alert>}
        {progress.data && <section aria-label="Approval progress">
          <h3 className="font-medium">Approval progress</h3>
          <p className="text-sm">{progress.data.status}{progress.data.deliveryStatus === "AwaitingConsumer" && " · Leave update pending"}</p>
          <ol className="text-sm">{progress.data.levels.map(level => <li key={level.number}>
            {level.name} · {level.status} · {level.approvedTasks}/{level.totalTasks} approved
          </li>)}</ol>
        </section>}
        <section aria-label="Reason"><h3 className="font-medium">Reason</h3><p className="whitespace-pre-wrap break-words">{detail.reason}</p></section>
        <section aria-label="Daily calculation"><h3 className="font-medium">Daily calculation</h3>
          <ul className="text-sm">{detail.days.map(day => <li key={day.date}>{day.date} · {dayPortionLabel[day.portion]} · {day.days}</li>)}</ul>
        </section>
        <section aria-label="Attachments" className="space-y-2">
          <h3 className="font-medium">Attachments</h3>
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
        {error && <Alert variant="destructive">{error}</Alert>}
        {draft && (confirm || confirmFile ? <div className="space-y-3">
          <p>{confirmFile ? `Remove ${confirmFile.fileName}?` : confirm === "submit" ? "Submit this application for approval?" : "Delete this draft and its attachments?"}</p>
          <div className="flex justify-end gap-2">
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
                setConfirm(undefined)
              } else {
                await applicationsApi.discard(company, id, detail.rowVersion)
                void client.invalidateQueries({ queryKey: [...rootKey(company), "list"] })
                close()
              }
            }) }}>{confirm === "submit" ? "Submit application" : "Delete"}</Button>
          </div>
        </div> : <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={() => setConfirm("delete")}>Delete draft</Button>
          <Button variant="outline" disabled={busy} onClick={() => onEdit(detail)}>Edit draft</Button>
          <Button disabled={busy} onClick={() => setConfirm("submit")}>Submit for approval</Button>
        </div>)}
      </div>}
  </Dialog>
}

function CompanyLeave({ company, canWrite }: { company: string; canWrite: boolean }) {
  const client = useQueryClient()
  const [offset, setOffset] = useState(0)
  const [opened, setOpened] = useState<string>()
  const [editing, setEditing] = useState<ApplicationDetails | "new">()
  const list = useQuery<Application[]>({ queryKey: [...rootKey(company), "list", offset], retry: false,
    refetchInterval: query => query.state.data?.some(row => awaitingApproval(row.status)) ? 10000 : false,
    queryFn: ({ signal }) => applicationsApi.list(company, offset, signal) })
  const options = useQuery({ queryKey: [...rootKey(company), "options"], retry: false, enabled: canWrite,
    queryFn: ({ signal }) => applicationsApi.options(company, signal) })
  const canCreate = !!(options.data?.employeeId || options.data?.employees.length)
  return <>
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    {canWrite && options.data && !canCreate && <Alert>Your account needs an active company employment to create a draft.</Alert>}
    <DirectorySurface title="Leave applications" toolbar={canCreate && <Button onClick={() => setEditing("new")}>New draft</Button>}
      footer={(offset > 0 || list.data?.length === pageSize) && <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" disabled={!offset} onClick={() => setOffset(offset - pageSize)}>Previous</Button>
        <Button size="sm" variant="outline" disabled={list.data?.length !== pageSize} onClick={() => setOffset(offset + pageSize)}>Next</Button>
      </div>}>
      {list.isPending ? <p role="status" className="p-4">Loading leave applications…</p>
        : list.error ? <Alert variant="destructive">{list.error.message}</Alert>
        : !list.data.length ? <EmptyState icon={<CalendarDays />} title="No leave applications" />
        : <DirectoryRows label="Leave applications" rows={list.data} columns={[
          { key: "type", label: "Leave type", primary: true, cell: row => row.leaveTypeName },
          { key: "dates", label: "Dates", cell: row => `${row.startDate} to ${row.endDate}` },
          { key: "days", label: "Days", cell: row => row.totalDays },
          { key: "status", label: "Status", cell: row => statusLabel(row.status) },
          { key: "details", label: "Actions", actions: true, cell: row => <Button variant="outline" size="sm" onClick={() => setOpened(row.id)}>Details</Button> },
        ]} />}
    </DirectorySurface>
    {opened && !editing && <Details company={company} id={opened} canWrite={canWrite && !!options.data} close={() => setOpened(undefined)} onEdit={setEditing} />}
    {editing && options.data && <LeaveDraftForm company={company} options={options.data} existing={editing === "new" ? undefined : editing}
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
  return <div className="space-y-5">
    <PageHeader title="My Leave" description="Prepare leave drafts and review the calculated days." />
    {company ? <CompanyLeave key={`${company}/${generation}`} company={company} canWrite={manage && company === writeCompany} />
      : <Alert>Select a company to view your leave applications.</Alert>}
  </div>
}
