import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { useId, useState, type FormEvent, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useMatch } from "react-router-dom"
import { Plus, Users } from "lucide-react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import CandidateEditor from "./CandidateEditor"
import { RecruitmentChoice, RecruitmentPages } from "./RecruitmentListControls"
import { availabilityName, availabilityValues, candidateApi, type Candidate, type CandidateOptions, type CandidateSummary } from "./candidate-api"
import { vacancyApi } from "./vacancy-api"

const size = 50
const availabilityChoices = availabilityValues.map((x, index) => ({ id: String(index + 1), name: availabilityName(x) }))
type Mode = "talent" | "consent" | "retention" | "archive" | "note" | "merge" | "application"
type Permissions = { manage: boolean; privacy: boolean; merge: boolean; confidential: boolean; vacancies: boolean }

export default function CandidatesPage() {
  const talentPool = Boolean(useMatch("/recruitment/talent-pool"))
  const ids = useCompanyIds()
  const selected = ids.length === 1 ? ids[0] : null
  const writeCompany = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const manageable = Boolean(selected && selected === writeCompany)
  const manage = usePermission("recruitment.candidates.manage")
  const privacy = usePermission("recruitment.candidates.privacy")
  const merge = usePermission("recruitment.candidates.merge")
  const confidential = usePermission("recruitment.candidate-notes.manage")
  const vacancies = usePermission("recruitment.vacancies.read")
  const permissions = { manage: manage && manageable, privacy: privacy && manageable, merge: merge && manageable,
    confidential: confidential && manageable, vacancies }
  return <div className="space-y-6">
    <PageHeader title={talentPool ? "Talent Pool" : "Candidates"} />
    {selected ? <CandidateWorkspace key={`${generation}:${talentPool}`} company={selected} talentPool={talentPool} permissions={permissions} />
      : <Alert>Select one company to view its candidates.</Alert>}
  </div>
}

function CandidateWorkspace({ company, talentPool, permissions }: { company: string; talentPool: boolean; permissions: Permissions }) {
  const api = candidateApi(company)
  const client = useQueryClient()
  const key = ["recruitment-candidates", company]
  const filtersId = useId()
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState("")
  const [sourceId, setSource] = useState("")
  const [categoryId, setCategory] = useState("")
  const [availability, setAvailability] = useState("")
  const [archived, setArchived] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [editor, setEditor] = useState<Candidate | "new" | null>(null)
  const filters = { search, sourceId, categoryId, availability, talentPool, archived, offset: page * size }
  const rows = useQuery({ queryKey: [...key, "list", filters], queryFn: ({ signal }) => api.list(filters, signal) })
  const options = useQuery({ queryKey: [...key, "options"], queryFn: ({ signal }) => api.options(signal) })
  return <>
    <DirectorySurface title={talentPool ? "Available talent" : "Candidate directory"} toolbar={<div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput label="Search candidates" value={search} onChange={value => { setSearch(value); setPage(0) }} />
        {permissions.manage && !talentPool && <Button type="button" onClick={() => setEditor("new")} disabled={!options.data}><Plus /> Register candidate</Button>}
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <RecruitmentChoice id={`${filtersId}-source`} label="Source filter" optional options={options.data?.sources ?? []} value={sourceId} change={x => { setSource(x); setPage(0) }} />
        <RecruitmentChoice id={`${filtersId}-category`} label="Category filter" optional options={options.data?.talentCategories ?? []} value={categoryId} change={x => { setCategory(x); setPage(0) }} />
        <RecruitmentChoice id={`${filtersId}-availability`} label="Availability filter" optional options={availabilityChoices} value={availability} change={x => { setAvailability(x); setPage(0) }} />
        {!talentPool && <label className="flex items-end gap-2 pb-1 text-sm"><Checkbox checked={archived} onChange={event => { setArchived(event.target.checked); setPage(0) }} /> Archived and merged</label>}
      </div>
    </div>}>
      {rows.isPending ? <LoadingState rows={3}>Loading candidates…</LoadingState> : rows.error ? <ErrorState className="p-4" message={rows.error.message} onRetry={() => void rows.refetch()} />
        : rows.data?.length ? <DirectoryRows rows={rows.data} label="Candidates" columns={[
          { key: "name", label: "Candidate", primary: true, cell: x => <div><Button type="button" variant="link" onClick={() => setSelected(x.id)}>{x.name}</Button>
            <div className="text-xs text-muted-foreground">{x.number} · {x.internal ? "Internal" : "External"}</div></div> },
          { key: "tags", label: "Tags", cell: x => <div className="flex flex-wrap gap-1">{x.tags.map(tag => <Badge key={tag} variant="outline">{tag}</Badge>)}</div> },
          { key: "availability", label: "Availability", cell: x => availabilityName(x.availability) },
          { key: "disposition", label: "Status", cell: x => <Badge variant="outline">{x.disposition}</Badge> },
        ]} /> : <EmptyState icon={<Users />} title="No matching candidates" />}
      <RecruitmentPages page={page} size={size} canAdvance={rows.data?.length === size} onChange={setPage} />
    </DirectorySurface>
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    {selected && !editor && <CandidateDetail key={selected} id={selected} company={company} permissions={permissions} options={options.data}
      onOpen={setSelected} onEdit={setEditor} onClose={() => setSelected(null)} />}
    {editor && options.data && permissions.manage && <CandidateEditor item={editor === "new" ? undefined : editor} options={options.data}
      onClose={() => setEditor(null)} onSave={async input => {
        const result = await api.save(input, editor === "new" ? undefined : editor.summary.id)
        await client.invalidateQueries({ queryKey: key })
        setSelected(result.summary.id)
        setEditor(null)
      }} />}
  </>
}

function CandidateDetail({ id, company, permissions, options, onOpen, onEdit, onClose }: {
  id: string; company: string; permissions: Permissions; options?: CandidateOptions; onOpen: (id: string) => void
  onEdit: (item: Candidate) => void; onClose: () => void
}) {
  const api = candidateApi(company)
  const client = useQueryClient()
  const key = ["recruitment-candidates", company]
  const query = useQuery({ queryKey: [...key, id], queryFn: ({ signal }) => api.get(id, signal) })
  const [mode, setMode] = useState<Mode | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [purpose, setPurpose] = useState("Resume")
  const fileId = useId()
  const item = query.data
  const active = item?.summary.disposition === "Active"
  const merged = item?.summary.disposition === "Merged"

  async function act(action: () => Promise<void>) {
    setBusy(true)
    setError("")
    try { await action(); setMode(null) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to complete this action.") }
    finally { await client.invalidateQueries({ queryKey: key }); setBusy(false) }
  }

  return <Dialog title={item?.summary.name ?? "Candidate"} size="lg" onClose={() => { if (!busy) onClose() }}>
    {query.isPending ? <LoadingState className="p-0">Loading candidate…</LoadingState> : query.error ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} /> : item && <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm"><Badge variant="outline">{item.summary.disposition}</Badge><Badge variant="outline">{item.summary.internal ? "Internal employee" : "External"}</Badge>
        <span>{item.summary.number}</span>{item.legalHold && <Badge variant="outline">Legal hold</Badge>}</div>
      {item.summary.mergedIntoId && <Button type="button" variant="outline" onClick={() => onOpen(item.summary.mergedIntoId!)}>Open canonical profile</Button>}
      {mode ? <CandidateAction mode={mode} item={item} company={company} permissions={permissions} options={options} busy={busy}
        act={act} onBack={() => setMode(null)} onOpen={onOpen} /> : <>
        <div className="flex flex-wrap gap-2">
          {active && permissions.manage && <>
            <Button type="button" variant="outline" disabled={!options} onClick={() => onEdit(item)}>Edit profile</Button>
            <Button type="button" variant="outline" disabled={!options} onClick={() => setMode("talent")}>Talent pool</Button>
            {permissions.vacancies && item.recruitmentConsent && <Button type="button" variant="outline" onClick={() => setMode("application")}>Register application</Button>}
          </>}
          {permissions.manage && !merged && <Button type="button" variant="outline" onClick={() => setMode("archive")}>{active ? "Archive" : "Restore"}</Button>}
          {active && permissions.privacy && <Button type="button" variant="outline" onClick={() => setMode("consent")}>Record consent</Button>}
          {permissions.privacy && item.summary.disposition !== "Disposed" && <Button type="button" variant="outline" onClick={() => setMode("retention")}>Retention and hold</Button>}
          {active && permissions.merge && <Button type="button" variant="outline" onClick={() => setMode("merge")}>Review possible duplicates</Button>}
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          {item.profile.email && <div><dt className="font-medium">Email</dt><dd>{item.profile.email}</dd></div>}
          {item.profile.phone && <div><dt className="font-medium">Phone</dt><dd>{item.profile.phone}</dd></div>}
          {item.profile.address && <div><dt className="font-medium">Address</dt><dd>{item.profile.address}</dd></div>}
          <div><dt className="font-medium">Availability</dt><dd>{availabilityName(item.summary.availability)}</dd></div>
          <div><dt className="font-medium">Consent</dt><dd>Recruitment: {item.recruitmentConsent ? "Recorded" : "Unavailable"} · Talent pool: {item.talentPoolConsent ? "Recorded" : "Unavailable"}</dd></div>
          {item.retainUntil && <div><dt className="font-medium">Retain until</dt><dd>{item.retainUntil}</dd></div>}
        </dl>
        <section className="space-y-1 text-sm"><h3 className="text-base font-medium">Qualifications</h3>
          <p>{item.profile.background.skills?.join(", ")}</p>
          {item.profile.background.education?.map((x, index) => <p key={`edu-${index}`}>{x.qualification} · {x.institution}{x.completionYear ? ` (${x.completionYear})` : ""}</p>)}
          {item.profile.background.employment?.map((x, index) => <p key={`job-${index}`}>{x.role} · {x.employer}</p>)}
          {item.profile.background.certifications?.map((x, index) => <p key={`cert-${index}`}>{x.name}{x.issuer ? ` · ${x.issuer}` : ""}</p>)}
        </section>
        <section className="space-y-2 text-sm"><h3 className="text-base font-medium">Documents</h3>
          {item.files.length === 0 && <p className="text-muted-foreground">No documents</p>}
          <div className="flex flex-wrap gap-2">{item.files.map(x => <Button key={x.id} type="button" variant="outline" size="sm" disabled={busy}
            onClick={() => void act(async () => {
              const blob = await api.download(item.summary.id, x.id)
              const href = URL.createObjectURL(blob)
              const link = document.createElement("a")
              link.href = href
              link.download = x.name
              link.click()
              setTimeout(() => URL.revokeObjectURL(href), 30000)
            })}>{x.name} · {x.purpose}</Button>)}</div>
          {active && permissions.manage && <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
            event.preventDefault()
            const form = event.currentTarget
            if (file) void act(async () => { await api.upload(item, file, purpose); setFile(null); form.reset() })
          }}>
            <RecruitmentChoice id={`${fileId}-purpose`} label="Document type" options={[{ id: "Resume", name: "Resume" }, { id: "Supporting", name: "Supporting document" }]}
              value={purpose} change={setPurpose} />
            <FormField label="File" htmlFor={fileId}><Input id={fileId} type="file" accept=".pdf,.png,.jpg,.jpeg,.docx" disabled={busy}
              onChange={event => setFile(event.target.files?.[0] ?? null)} /></FormField>
            <Button type="submit" variant="outline" disabled={!file || busy}>Upload</Button>
          </form>}
        </section>
        <section className="space-y-1 text-sm"><h3 className="text-base font-medium">Applications</h3>
          {item.applications.length === 0 && <p className="text-muted-foreground">No applications</p>}
          {item.applications.map(x => <p key={x.id}>{x.vacancyTitle} · {x.number} · {x.stage}</p>)}
        </section>
        <section className="space-y-2 text-sm"><h3 className="text-base font-medium">Recruiter notes</h3>
          {item.notes.map(x => <p key={x.id} className="whitespace-pre-wrap">{x.confidential && <Badge variant="outline">Confidential</Badge>} {x.text}</p>)}
          {active && (permissions.manage || permissions.confidential) && <Button type="button" variant="outline" onClick={() => setMode("note")}>Add note</Button>}
        </section>
        <section className="space-y-2 text-sm"><h3 className="text-base font-medium">Activity history</h3>
          <ol className="space-y-1">{item.history.map(x => <li key={x.id}>{x.eventType}{x.noticeVersion ? ` · ${x.noticeVersion}` : ""}{x.reason ? ` · ${x.reason}` : ""}</li>)}</ol>
        </section>
      </>}
      {error && <Alert variant="destructive">{error}</Alert>}
    </div>}
  </Dialog>
}

function CandidateAction({ mode, item, company, permissions, options, busy, act, onBack, onOpen }: {
  mode: Mode; item: Candidate; company: string; permissions: Permissions; options?: CandidateOptions; busy: boolean
  act: (action: () => Promise<void>) => Promise<void>; onBack: () => void; onOpen: (id: string) => void
}) {
  const field = useId()
  const api = candidateApi(company)
  const [reason, setReason] = useState("")
  const [category, setCategory] = useState(item.summary.talentCategoryId ?? "")
  const [availability, setAvailability] = useState(String(availabilityValues.indexOf(item.summary.availability) + 1))
  const [tags, setTags] = useState(item.summary.tags.join(", "))
  const [notice, setNotice] = useState("")
  const [recruitmentConsent, setRecruitmentConsent] = useState(item.recruitmentConsent)
  const [talentConsent, setTalentConsent] = useState(item.talentPoolConsent)
  const [hold, setHold] = useState(item.legalHold)
  const [retention, setRetention] = useState(item.retainUntil ?? "")
  const [confidential, setConfidential] = useState(!permissions.manage && permissions.confidential)
  const [target, setTarget] = useState<CandidateSummary | null>(null)
  const [vacancy, setVacancy] = useState("")
  const [page, setPage] = useState(0)
  const [submissionKey] = useState(() => crypto.randomUUID())
  const duplicates = useQuery({ queryKey: ["recruitment-candidates", company, item.summary.id, "duplicates"], enabled: mode === "merge",
    queryFn: ({ signal }) => api.duplicates(item.summary.id, signal) })
  const vacancies = useQuery({ queryKey: ["recruitment-candidates", company, "vacancies", page], enabled: mode === "application",
    queryFn: ({ signal }) => vacancyApi(company).vacancies(page * size, signal) })

  const forms: Record<Mode, { label: string; fields?: ReactNode; save: () => Promise<unknown>; blocked?: boolean }> = {
    talent: { label: "Save talent pool details", fields: <>
      <RecruitmentChoice id={`${field}-category`} label="Talent category" optional options={item.talentPoolConsent ? options?.talentCategories ?? [] : []} value={category} change={setCategory} />
      {!item.talentPoolConsent && <Alert>Record the candidate’s talent pool consent before assigning a category.</Alert>}
      <RecruitmentChoice id={`${field}-available`} label="Availability" options={availabilityChoices} value={availability} change={setAvailability} />
      <FormField label="Tags, separated by commas" htmlFor={`${field}-tags`}><Input id={`${field}-tags`} value={tags} onChange={event => setTags(event.target.value)} /></FormField>
    </>, save: () => api.talent(item, category || null, Number(availability), tags.split(",").map(x => x.trim()).filter(Boolean)) },
    consent: { label: "Save consent record", fields: <>
      <FormField label="Privacy notice version" htmlFor={`${field}-notice`} required><Input id={`${field}-notice`} value={notice} required maxLength={80} onChange={event => setNotice(event.target.value)} /></FormField>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={recruitmentConsent} onChange={event => setRecruitmentConsent(event.target.checked)} /> Recruitment consent obtained</label>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={talentConsent} onChange={event => setTalentConsent(event.target.checked)} /> Talent pool consent obtained</label>
    </>, save: () => api.consent(item, notice, recruitmentConsent, talentConsent, reason) },
    retention: { label: "Save retention policy", fields: <>
      <FormField label="Retain until" htmlFor={`${field}-retention`}><Input id={`${field}-retention`} type="date" value={retention} onChange={event => setRetention(event.target.value)} /></FormField>
      <p className="text-sm text-muted-foreground">Eligible profiles are anonymized automatically on this date using the company’s local business date. Legal holds, active applications, and HRIS-linked hires are protected. Merged profiles wait until all linked profiles have due dates. Leave blank to disable automatic disposal.</p>
      <label className="flex items-center gap-2 text-sm"><Checkbox checked={hold} onChange={event => setHold(event.target.checked)} /> Legal hold</label>
    </>, save: () => api.retention(item, retention || null, hold, reason) },
    archive: { label: item.summary.disposition === "Archived" ? "Restore candidate" : "Archive candidate", save: () => api.archive(item, reason) },
    note: { label: "Save note", fields: permissions.confidential && <label className="flex items-center gap-2 text-sm">
      <Checkbox checked={confidential} disabled={!permissions.manage} onChange={event => setConfidential(event.target.checked)} /> Confidential note</label>,
      save: () => api.note(item, reason, confidential) },
    merge: { label: "Merge into selected profile", blocked: !target, fields: <>
      {duplicates.isPending ? <LoadingState className="p-0">Checking contact matches…</LoadingState> : duplicates.error ? <ErrorState className="p-4" message={duplicates.error.message} onRetry={() => void duplicates.refetch()} />
        : duplicates.data?.length ? <fieldset className="space-y-2"><legend className="text-sm font-medium">Keep this profile</legend>
          {duplicates.data.map(x => <label key={x.candidate.id} className="flex items-center gap-2 text-sm">
            <input type="radio" name={`${field}-merge`} checked={target?.id === x.candidate.id} onChange={() => setTarget(x.candidate)} />
            <span>{x.candidate.name} · {x.candidate.number} · {[x.emailMatch && "Email", x.phoneMatch && "Phone", x.employmentMatch && "Employment"].filter(Boolean).join(" and ")} match</span>
          </label>)}</fieldset> : <Alert>No candidate profiles match these contact details.</Alert>}
    </>, save: async () => { const result = await api.merge(item, target!, reason); onOpen(result.summary.id) } },
    application: { label: "Register application", blocked: !vacancy, fields: <>
      {vacancies.error ? <ErrorState className="p-4" message={vacancies.error.message} onRetry={() => void vacancies.refetch()} />
        : <RecruitmentChoice id={`${field}-vacancy`} label="Open vacancy" options={(vacancies.data ?? []).filter(x => x.status === "Open").map(x => ({ id: x.id, name: `${x.title} · ${x.number}` }))}
          value={vacancy} change={setVacancy} />}
      <RecruitmentPages page={page} size={size} canAdvance={vacancies.data?.length === size} onChange={value => { setVacancy(""); setPage(value) }} />
    </>, save: () => api.apply(item, vacancy, submissionKey) },
  }
  const form = forms[mode]
  const needsReason = mode !== "talent" && mode !== "application"
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!form.blocked) void act(async () => { await form.save() })
  }
  return <form className="space-y-3" onSubmit={submit}>
    <fieldset disabled={busy} className="space-y-3">
      {form.fields}
      {needsReason && <FormField label={mode === "note" ? "Note" : "Reason"} htmlFor={`${field}-reason`} required>
        <Textarea id={`${field}-reason`} required maxLength={mode === "note" ? 2500 : 500}
          value={reason} onChange={event => setReason(event.target.value)} />
      </FormField>}
    </fieldset>
    <DialogActions><Button type="button" variant="outline" disabled={busy} onClick={onBack}>Back</Button>
      <Button type="submit" disabled={busy || form.blocked}>{form.label}</Button></DialogActions>
  </form>
}
