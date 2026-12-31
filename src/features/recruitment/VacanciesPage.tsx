import { DialogActions } from "@/components/ui/dialog-actions"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Briefcase, Plus } from "lucide-react"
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
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { RecruitmentChoice, RecruitmentPages } from "./RecruitmentListControls"
import { vacancyApi, workArrangements, type Demand, type Vacancy, type VacancyContent, type VacancyInput, type VacancyOptions, type VacancyStatus } from "./vacancy-api"

const size = 50
const statusLabel = (status: VacancyStatus) => status === "OnHold" ? "On hold" : status

export default function VacanciesPage() {
  const ids = useCompanyIds()
  const write = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const manage = usePermission("recruitment.vacancies.manage")
  const company = ids.length === 1 ? ids[0] : null
  return <div className="space-y-6">
    <PageHeader title="Job Requisitions and Vacancies" />
    {company ? <VacancyWorkspace key={generation} company={company} canEdit={manage && company === write} />
      : <Alert>Select one company to view its job requisitions and vacancies.</Alert>}
  </div>
}

function VacancyWorkspace({ company, canEdit }: { company: string; canEdit: boolean }) {
  const api = vacancyApi(company)
  const client = useQueryClient()
  const key = ["recruitment-vacancies", company]
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [edit, setEdit] = useState<Vacancy | Demand | null>(null)
  const list = useQuery({ queryKey: [...key, "list", page], queryFn: ({ signal }) => api.vacancies(page * size, signal) })
  const options = useQuery({ queryKey: [...key, "options"], queryFn: ({ signal }) => api.options(signal) })
  const position = (request: Demand) => options.data?.organization.positions.find(x => x.departmentId === request.departmentId && x.positionId === request.positionId)?.name

  return <>
    <DirectorySurface title="Approved requisitions">
      {options.isPending ? <LoadingState rows={3}>Loading approved requests…</LoadingState>
        : options.error ? <ErrorState className="p-4" message={options.error.message} onRetry={() => void options.refetch()} />
        : options.data?.requisitions.length ? <DirectoryRows label="Approved requisitions" rows={options.data.requisitions} columns={[
          { key: "request", label: "Requisition", primary: true, cell: x => <span>{x.number}<br /><span className="text-muted-foreground">{position(x) ?? "Unavailable position"}</span></span> },
          { key: "approved", label: "Approved", cell: x => x.approved },
          { key: "available", label: "Unallocated", cell: x => x.available },
          { key: "target", label: "Target date", cell: x => x.targetHiringDate },
          { key: "actions", label: "Actions", actions: true, cell: x => canEdit && <Button type="button" size="sm" variant="outline"
            disabled={x.available <= 0} onClick={() => setEdit(x)}><Plus /> New vacancy</Button> },
        ]} /> : <EmptyState icon={<Briefcase />} title="No approved requisitions" />}
    </DirectorySurface>
    <DirectorySurface title="Vacancies">
      {list.isPending ? <LoadingState rows={3}>Loading vacancies…</LoadingState>
        : list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : list.data?.length ? <DirectoryRows label="Vacancies" rows={list.data} columns={[
          { key: "title", label: "Vacancy", primary: true, cell: x => <div><Button type="button" variant="link" onClick={() => setSelected(x.id)}>{x.title}</Button>
            <div className="text-xs text-muted-foreground">{x.number} · {x.requisitionNumber}</div></div> },
          { key: "recruiter", label: "Recruiter", cell: x => options.data?.organization.employees.find(employee => employee.id === x.recruiterId)?.name ?? "Unassigned" },
          { key: "headcount", label: "Hired / allocated", cell: x => `${x.hired} / ${x.headcount}` },
          { key: "remaining", label: "Remaining", cell: x => x.remaining },
          { key: "deadline", label: "Closes", cell: x => x.closesOn },
          { key: "status", label: "Status", cell: x => <Badge variant="outline">{statusLabel(x.status)}</Badge> },
        ]} /> : <EmptyState icon={<Briefcase />} title="No vacancies" />}
      <RecruitmentPages page={page} canAdvance={list.data?.length === size} size={size} onChange={setPage} />
    </DirectorySurface>
    {selected && !edit && <VacancyDetail id={selected} company={company} canEdit={canEdit} options={options.data}
      onClose={() => setSelected(null)} onEdit={setEdit} />}
    {edit && options.data && canEdit && <VacancyEditor options={options.data} source={edit} onClose={() => setEdit(null)} save={async input => {
      const result = await api.save(input, "summary" in edit ? edit.summary.id : undefined)
      await client.invalidateQueries({ queryKey: key })
      setSelected(result.summary.id)
      setEdit(null)
    }} />}
  </>
}

function VacancyDetail({ id, company, options, canEdit, onClose, onEdit }: {
  id: string; company: string; options?: VacancyOptions; canEdit: boolean; onClose: () => void; onEdit: (vacancy: Vacancy) => void
}) {
  const api = vacancyApi(company)
  const client = useQueryClient()
  const key = ["recruitment-vacancies", company]
  const [status, setStatus] = useState<VacancyStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const query = useQuery({ queryKey: [...key, id], queryFn: ({ signal }) => api.get(id, signal) })
  const item = query.data
  const current = item?.summary.status
  const transitions: VacancyStatus[] = current === "Draft" ? ["Open", "Cancelled"] : current === "Open" ? ["OnHold", "Closed", "Cancelled"]
    : current === "OnHold" ? ["Open", "Closed", "Cancelled"] : current === "Closed" ? ["Open", "Cancelled"] : []

  async function apply() {
    if (!item || !status) return
    setBusy(true)
    setError("")
    try { await api.vacancyStatus(item, status); setStatus(null) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to change vacancy status.") }
    finally { await client.invalidateQueries({ queryKey: key }); setBusy(false) }
  }

  return <Dialog title={item?.summary.title ?? "Vacancy"} onClose={() => { if (!busy) onClose() }}>
    {query.isPending ? <LoadingState className="p-0">Loading vacancy…</LoadingState> : query.error ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} /> : item && <div className="space-y-4">
      <p className="text-sm">{item.summary.number} · {item.summary.requisitionNumber} · <Badge variant="outline">{statusLabel(item.summary.status)}</Badge></p>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <div>Allocated: {item.summary.headcount}</div><div>Remaining: {item.summary.remaining}</div>
        <div>Hired: {item.summary.hired}</div><div>Reserved: {item.summary.reserved}</div>
        <div>Opens: {item.content.opensOn}</div><div>Closes: {item.content.closesOn}</div>
      </div>
      <p className="whitespace-pre-wrap text-sm">{item.content.description}</p>
      <dl className="space-y-2 text-sm">
        <div><dt className="font-medium">Responsibilities</dt><dd className="whitespace-pre-wrap">{item.content.responsibilities}</dd></div>
        <div><dt className="font-medium">Qualifications</dt><dd className="whitespace-pre-wrap">{item.content.qualifications}</dd></div>
        <div><dt className="font-medium">Recruiter</dt><dd>{options?.organization.employees.find(x => x.id === item.content.recruiterId)?.name ?? "Unassigned"}</dd></div>
        <div><dt className="font-medium">Hiring manager</dt><dd>{options?.organization.employees.find(x => x.id === item.content.hiringManagerId)?.name ?? "Unassigned"}</dd></div>
        {item.compensation && <div><dt className="font-medium">Approved compensation</dt><dd>{item.compensation.currency} {item.compensation.minimum.toLocaleString()} to {item.compensation.maximum.toLocaleString()}</dd></div>}
      </dl>
      <ol aria-label="Vacancy history" className="space-y-1 text-sm">{item.history.map(x => <li key={x.id}>{x.action} · {statusLabel(x.status as VacancyStatus)} · {new Date(x.occurredAtUtc).toLocaleString()}</li>)}</ol>
      {error && <Alert variant="destructive">{error}</Alert>}
      {canEdit && <div className="flex flex-wrap gap-2">
        {status ? <><Button type="button" disabled={busy} onClick={() => void apply()}>Confirm {statusLabel(status).toLowerCase()}</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setStatus(null)}>Back</Button></>
          : <>
            {current !== "Filled" && current !== "Cancelled" && <Button type="button" variant="outline" disabled={!options} onClick={() => onEdit(item)}>Edit</Button>}
            {transitions.map(value => <Button type="button" variant="outline" key={value} onClick={() => setStatus(value)}>{value === "Cancelled" ? "Cancel vacancy" : value === "Closed" ? "Close vacancy" : statusLabel(value)}</Button>)}
          </>}
      </div>}
    </div>}
  </Dialog>
}

function VacancyEditor({ options, source, onClose, save }: {
  options: VacancyOptions; source: Demand | Vacancy; onClose: () => void; save: (input: VacancyInput) => Promise<void>
}) {
  const field = useId()
  const existing = "summary" in source ? source : null
  const demand = existing ? options.requisitions.find(x => x.id === existing.summary.manpowerRequestId) : source as Demand
  const [key] = useState(() => crypto.randomUUID())
  const [value, setValue] = useState<VacancyContent>(existing?.content ?? {
    title: options.organization.positions.find(x => x.departmentId === demand?.departmentId && x.positionId === demand?.positionId)?.name ?? "",
    description: "", responsibilities: "", qualifications: "", skills: null, experience: null, education: null,
    arrangement: 1, workLocationId: null, recruiterId: null, hiringManagerId: null, opensOn: options.organization.today,
    closesOn: demand?.targetHiringDate && demand.targetHiringDate > options.organization.today ? demand.targetHiringDate : options.organization.today,
    pipelineId: options.pipelines.length === 1 ? options.pipelines[0].id : "", headcount: demand?.available ?? 1, showCompensation: false,
  })
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  function set<K extends keyof VacancyContent>(key: K, entry: VacancyContent[K]) { setValue(current => ({ ...current, [key]: entry })) }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError("")
    try {
      await save({ manpowerRequestId: existing?.summary.manpowerRequestId ?? demand!.id, creationKey: key, content: value, rowVersion: existing?.rowVersion })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save vacancy.") }
    finally { setBusy(false) }
  }

  return <Dialog title={existing ? "Edit vacancy" : `New vacancy · ${demand?.number}`} onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={submit}>
      <fieldset className="space-y-4" disabled={busy}>
        <FormField label="Job title" htmlFor={`${field}-title`} required><Input id={`${field}-title`} required maxLength={160} value={value.title} onChange={event => set("title", event.target.value)} /></FormField>
        {([ ["description", "Description", 6000], ["responsibilities", "Responsibilities", 4000], ["qualifications", "Qualifications", 4000],
          ["skills", "Required skills", 2000], ["experience", "Required experience", 1000], ["education", "Required education", 1000] ] as const).map(([key, label, max]) => {
          const required = key === "description" || key === "responsibilities" || key === "qualifications"
          return <FormField key={key} label={label} htmlFor={`${field}-${key}`} required={required}>
            <Textarea id={`${field}-${key}`} required={required}
              maxLength={max} value={value[key] ?? ""} onChange={event => set(key, event.target.value)} />
          </FormField>
        })}
        <div className="grid gap-3 sm:grid-cols-2">
          <RecruitmentChoice id={`${field}-arrangement`} label="Work arrangement" value={String(value.arrangement)}
            options={Object.entries(workArrangements).map(([id, name]) => ({ id, name }))} change={id => set("arrangement", Number(id) as VacancyContent["arrangement"])} />
          <RecruitmentChoice id={`${field}-location`} label="Work location" value={value.workLocationId ?? ""} options={options.organization.workLocations}
            change={id => set("workLocationId", id || null)} optional={value.arrangement === 3} />
          <RecruitmentChoice id={`${field}-recruiter`} label="Recruiter" value={value.recruiterId ?? ""} options={options.organization.employees} change={id => set("recruiterId", id || null)} optional />
          <RecruitmentChoice id={`${field}-manager`} label="Hiring manager" value={value.hiringManagerId ?? ""} options={options.organization.employees} change={id => set("hiringManagerId", id || null)} optional />
          <RecruitmentChoice id={`${field}-pipeline`} label="Pipeline" value={value.pipelineId} options={options.pipelines} change={id => set("pipelineId", id)} />
          <FormField label="Allocated headcount" htmlFor={`${field}-count`} required><Input id={`${field}-count`} required type="number" min={1}
            max={(demand?.available ?? 0) + (existing?.summary.headcount ?? 0)} value={value.headcount} onChange={event => set("headcount", Number(event.target.value))} /></FormField>
          <FormField label="Applications open" htmlFor={`${field}-opens`} required><Input id={`${field}-opens`} required type="date" value={value.opensOn} onChange={event => set("opensOn", event.target.value)} /></FormField>
          <FormField label="Applications close" htmlFor={`${field}-closes`} required><Input id={`${field}-closes`} required type="date" min={value.opensOn} value={value.closesOn} onChange={event => set("closesOn", event.target.value)} /></FormField>
        </div>
        {options.canPublishCompensation && <label className="flex items-center gap-2 text-sm"><Checkbox checked={value.showCompensation}
          onChange={event => set("showCompensation", event.target.checked)} /> Show approved compensation on postings</label>}
      </fieldset>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save vacancy"}</Button></DialogActions>
    </form>
  </Dialog>
}
