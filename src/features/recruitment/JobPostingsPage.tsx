import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { FileText, Plus } from "lucide-react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { RecruitmentChoice, RecruitmentPages } from "./RecruitmentListControls"
import { vacancyApi, workArrangements, type PostingStatus } from "./vacancy-api"

const size = 50
const actions: Record<PostingStatus, PostingStatus[]> = {
  Draft: ["Published", "Closed"], Published: ["Unpublished", "Closed"], Unpublished: ["Published", "Closed"], Closed: ["Published"],
}
const labels: Record<PostingStatus, string> = { Draft: "Draft", Published: "Publish", Unpublished: "Unpublish", Closed: "Close posting" }

export default function JobPostingsPage() {
  const companies = useCompanyIds()
  const writeCompany = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const manage = usePermission("recruitment.postings.manage")
  const company = companies.length === 1 ? companies[0] : null
  return <div className="space-y-6">
    <PageHeader title="Job Postings" />
    {company ? <PostingWorkspace key={generation} company={company} canEdit={manage && company === writeCompany} />
      : <Alert>Select one company to view its job postings.</Alert>}
  </div>
}

function PostingWorkspace({ company, canEdit }: { company: string; canEdit: boolean }) {
  const api = vacancyApi(company)
  const client = useQueryClient()
  const key = ["recruitment-postings", company]
  const [page, setPage] = useState(0)
  const [creating, setCreating] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const posts = useQuery({ queryKey: [...key, "list", page], queryFn: ({ signal }) => api.postings(page * size, signal) })
  return <>
    <DirectorySurface title="Postings by channel" toolbar={canEdit && <Button type="button" onClick={() => setCreating(true)}><Plus /> New posting</Button>}>
      {posts.isPending ? <LoadingState rows={3}>Loading postings…</LoadingState>
        : posts.error ? <ErrorState className="p-4" message={posts.error.message} onRetry={() => void posts.refetch()} />
        : posts.data?.length ? <DirectoryRows rows={posts.data} label="Job postings" columns={[
          { key: "title", label: "Posting", primary: true, cell: x => <div><Button type="button" variant="link" onClick={() => setSelected(x.id)}>{x.title}</Button>
            <div className="text-xs text-muted-foreground">{x.number} · {x.vacancyNumber}</div></div> },
          { key: "audience", label: "Audience", cell: x => x.audience },
          { key: "channel", label: "Channel", cell: x => x.channel },
          { key: "window", label: "Application window", cell: x => `${x.opensOn} to ${x.closesOn}` },
          { key: "status", label: "Status", cell: x => <Badge variant="outline">{x.status}</Badge> },
        ]} /> : <EmptyState icon={<FileText />} title="No job postings" />}
      <RecruitmentPages page={page} size={size} canAdvance={posts.data?.length === size} onChange={setPage} />
    </DirectorySurface>
    {creating && canEdit && <CreatePosting company={company} onClose={() => setCreating(false)} save={async input => {
      const result = await api.createPosting(input)
      await client.invalidateQueries({ queryKey: key })
      setCreating(false)
      setSelected(result.id)
    }} />}
    {selected && !creating && <PreviewPosting company={company} id={selected} canEdit={canEdit} onClose={() => setSelected(null)} />}
  </>
}

function CreatePosting({ company, onClose, save }: {
  company: string; onClose: () => void; save: (input: { vacancyId: string; channel: string; audience: number; creationKey: string }) => Promise<void>
}) {
  const field = useId()
  const api = vacancyApi(company)
  const [vacancyId, setVacancy] = useState("")
  const [channel, setChannel] = useState("")
  const [audience, setAudience] = useState("2")
  const [page, setPage] = useState(0)
  const [creationKey] = useState(() => crypto.randomUUID())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const vacancies = useQuery({ queryKey: ["recruitment-postings", company, "vacancy-choices", page],
    queryFn: ({ signal }) => api.vacancies(page * size, signal, true) })

  async function create(event: FormEvent) {
    event.preventDefault()
    if (!vacancyId) return
    setBusy(true)
    setError("")
    try { await save({ vacancyId, channel, audience: Number(audience), creationKey }) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create posting.") }
    finally { setBusy(false) }
  }

  return <Dialog title="New posting" onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={create}>
      <fieldset className="space-y-4" disabled={busy}>
        {vacancies.isPending ? <LoadingState className="p-0">Loading vacancies…</LoadingState> : vacancies.error ? <ErrorState className="p-4" message={vacancies.error.message} onRetry={() => void vacancies.refetch()} />
          : <RecruitmentChoice id={`${field}-vacancy`} label="Vacancy" value={vacancyId} change={setVacancy}
            options={(vacancies.data ?? []).map(x => ({ id: x.id, name: `${x.title} · ${x.number}` }))} />}
        <RecruitmentPages page={page} size={size} canAdvance={vacancies.data?.length === size} onChange={next => { setVacancy(""); setPage(next) }} />
        <RecruitmentChoice id={`${field}-audience`} label="Posting audience" value={audience} change={setAudience}
          options={[{ id: "1", name: "Internal" }, { id: "2", name: "External" }]} />
        <FormField label="Channel code" htmlFor={`${field}-channel`} required>
          <Input id={`${field}-channel`} value={channel} maxLength={30} required onChange={event => setChannel(event.target.value)} />
        </FormField>
      </fieldset>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={!vacancyId || busy}>Create draft</Button></DialogActions>
    </form>
  </Dialog>
}

function PreviewPosting({ company, id, canEdit, onClose }: { company: string; id: string; canEdit: boolean; onClose: () => void }) {
  const api = vacancyApi(company)
  const client = useQueryClient()
  const key = ["recruitment-postings", company]
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const preview = useQuery({ queryKey: [...key, id], queryFn: ({ signal }) => api.preview(id, signal) })
  const item = preview.data

  async function apply(status: PostingStatus) {
    if (!item) return
    setBusy(true)
    setError("")
    try { await api.postingStatus(item.posting, status) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to change posting status.") }
    finally { await client.invalidateQueries({ queryKey: key }); setBusy(false) }
  }

  return <Dialog title={item?.content.title ?? "Posting preview"} onClose={() => { if (!busy) onClose() }}>
    {preview.isPending ? <LoadingState className="p-0">Loading preview…</LoadingState>
      : preview.error ? <ErrorState className="p-4" message={preview.error.message} onRetry={() => void preview.refetch()} />
      : item && <div className="space-y-4">
        <div className="flex flex-wrap gap-2"><Badge variant="outline">{item.posting.audience}</Badge><Badge variant="outline">{item.posting.channel}</Badge>
          <Badge variant="outline">{item.posting.status}</Badge></div>
        <p className="text-sm text-muted-foreground">{[item.department, item.employmentType, workArrangements[item.content.arrangement], item.workLocation].filter(Boolean).join(" · ")}</p>
        <p className="whitespace-pre-wrap text-sm">{item.content.description}</p>
        {([ ["Responsibilities", item.content.responsibilities], ["Qualifications", item.content.qualifications], ["Skills", item.content.skills],
          ["Experience", item.content.experience], ["Education", item.content.education] ] as const).map(([label, text]) => text && <section key={label}>
          <h3 className="text-sm font-medium">{label}</h3><p className="whitespace-pre-wrap text-sm">{text}</p>
        </section>)}
        {item.compensation && <p className="text-sm">Compensation: {item.compensation.currency} {item.compensation.minimum.toLocaleString()} to {item.compensation.maximum.toLocaleString()}</p>}
        <p className="text-sm">Applications: {item.posting.opensOn} to {item.posting.closesOn} · {item.currentlyVisible ? "Window active" : "Window inactive"}</p>
        <ol aria-label="Posting history" className="space-y-1 text-sm">{item.history.map(x => <li key={x.id}>{x.action} · {x.status} · {new Date(x.occurredAtUtc).toLocaleString()}</li>)}</ol>
        {error && <Alert variant="destructive">{error}</Alert>}
        {canEdit && <div className="flex flex-wrap gap-2">{actions[item.posting.status].map(status => <Button key={status} type="button"
          disabled={busy || status === "Published" && item.posting.vacancyStatus !== "Open"} onClick={() => void apply(status)}
          variant={status === "Published" ? "default" : "outline"}>{status === "Published" && item.posting.status === "Closed" ? "Reopen and publish" : labels[status]}</Button>)}</div>}
      </div>}
  </Dialog>
}
