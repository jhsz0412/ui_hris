import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowDown, ArrowUp, Plus, Settings, X } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyIds, useWriteCompanyId, useCompanyGeneration } from "@/services/company-context"
import { recruitmentSettingsApi as api, referenceKinds, type Pipeline, type Reference, type ReferenceKind, type Setting } from "./settings-api"

type SettingsView = ReferenceKind | "pipelines"
type Editor = { view: "reference"; item?: Reference } | { view: "pipeline"; item?: Pipeline }

export default function RecruitmentSettingsPage() {
  const companies = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const canManage = usePermission("recruitment.settings.manage")
  const companyId = companies.length === 1 ? companies[0] : null

  return <div className="space-y-6">
    <PageHeader title="Recruitment Settings" />
    {companyId ? <CompanySettings key={`${companyId}:${generation}`} companyId={companyId} canEdit={canManage && companyId === writeCompanyId} />
      : <Alert>Select one company to view its recruitment settings.</Alert>}
  </div>
}

function CompanySettings({ companyId, canEdit }: { companyId: string; canEdit: boolean }) {
  const client = useQueryClient()
  const [view, setView] = useState<SettingsView>("Source")
  const [editor, setEditor] = useState<Editor | null>(null)
  const isPipeline = view === "pipelines"
  const key = ["recruitment-settings", companyId]
  const references = useQuery({
    queryKey: [...key, view], enabled: !isPipeline,
    queryFn: ({ signal }) => api.references(companyId, view as ReferenceKind, signal),
  })
  const pipelines = useQuery({
    queryKey: [...key, "pipelines"], enabled: isPipeline,
    queryFn: ({ signal }) => api.pipelines(companyId, signal),
  })
  const stages = useQuery({
    queryKey: [...key, "Stage"], enabled: isPipeline,
    queryFn: ({ signal }) => api.references(companyId, "Stage", signal),
  })
  const query = isPipeline ? pipelines : references
  const label = isPipeline ? "Recruitment pipelines" : referenceKinds[view]
  const rows: (Reference | Pipeline)[] = query.data ?? []
  const stageNames = new Map(stages.data?.map(stage => [stage.id, stage.name]))

  return <>
    <DirectorySurface title={label} toolbar={<div className="flex flex-wrap items-center justify-between gap-3">
      <Select aria-label="Settings category" value={view} onChange={event => setView(event.target.value as SettingsView)}>
        {Object.entries(referenceKinds).map(([kind, name]) => <option value={kind} key={kind}>{name}</option>)}
        <option value="pipelines">Recruitment pipelines</option>
      </Select>
      {canEdit && <Button type="button" disabled={isPipeline && !stages.isSuccess}
        onClick={() => setEditor(isPipeline ? { view: "pipeline" } : { view: "reference" })}>
        <Plus /> {isPipeline ? "New pipeline" : "New value"}
      </Button>}
    </div>}>
      {query.isPending || isPipeline && stages.isPending ? <LoadingState rows={3} className="p-5">Loading settings…</LoadingState>
        : query.error || isPipeline && stages.error ? <div className="p-5"><Alert variant="destructive">{(query.error ?? stages.error)?.message}</Alert></div>
        : rows.length === 0 ? <EmptyState icon={<Settings />} title={`No ${label.toLowerCase()}`} />
        : <DirectoryRows label={label} rows={rows} columns={[
          { key: "name", label: "Name", primary: true, cell: item => <div>
            <div className="font-medium">{item.name}</div>
            <div className="text-xs text-muted-foreground">{item.code}</div>
            {item.description && <div className="text-sm">{item.description}</div>}
          </div> },
          { key: "order", label: isPipeline ? "Stage order" : "Sort order", cell: item => "stageIds" in item
            ? item.stageIds.map(id => stageNames.get(id) ?? "Unavailable stage").join(" → ") : item.sortOrder },
          { key: "status", label: "Status", cell: item => <DirectoryState active={item.isActive} /> },
          { key: "edit", label: "Actions", actions: true, cell: item => canEdit && <Button type="button" variant="outline" size="sm"
            aria-label={`Edit ${item.name}`} onClick={() => setEditor("stageIds" in item ? { view: "pipeline", item } : { view: "reference", item })}>Edit</Button> },
        ]} />}
    </DirectorySurface>
    {editor && canEdit && <SettingsForm editor={editor} stages={stages.data ?? []} onClose={() => setEditor(null)} save={async (details, order, stageIds, requiresFinalSelectionApproval, requiresOfferApproval) => {
      if (editor.view === "pipeline") await api.savePipeline(companyId, { ...details, stageIds, requiresFinalSelectionApproval, requiresOfferApproval }, editor.item)
      else await api.saveReference(companyId, view as ReferenceKind, { ...details, sortOrder: order }, editor.item)
      setEditor(null)
      await client.invalidateQueries({ queryKey: key })
    }} />}
  </>
}

function SettingsForm({ editor, stages, onClose, save }: {
  editor: Editor
  stages: Reference[]
  onClose: () => void
  save: (details: Setting, order: number, stageIds: string[], requiresFinalSelectionApproval: boolean,
    requiresOfferApproval: boolean) => Promise<void>
}) {
  const field = useId()
  const item = editor.item
  const pipeline = editor.view === "pipeline"
  const [code, setCode] = useState(item?.code ?? "")
  const [name, setName] = useState(item?.name ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [active, setActive] = useState(item?.isActive ?? true)
  const [order, setOrder] = useState(editor.view === "reference" ? editor.item?.sortOrder ?? 0 : 0)
  const [stageIds, setStageIds] = useState(editor.view === "pipeline" ? editor.item?.stageIds ?? [] : [])
  const [requiresFinalSelectionApproval, setRequiresFinalSelectionApproval] = useState(
    editor.view === "pipeline" ? editor.item?.requiresFinalSelectionApproval ?? false : false)
  const [requiresOfferApproval, setRequiresOfferApproval] = useState(
    editor.view === "pipeline" ? editor.item?.requiresOfferApproval ?? false : false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const available = stages.filter(stage => !stageIds.includes(stage.id) && (!active || stage.isActive))

  function move(index: number, to: number) {
    const reordered = [...stageIds]
    reordered[index] = stageIds[to]
    reordered[to] = stageIds[index]
    setStageIds(reordered)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError("")
    setBusy(true)
    try { await save({ code, name, description: description.trim() || null, isActive: active }, order, stageIds,
      requiresFinalSelectionApproval, requiresOfferApproval) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save settings.") }
    finally { setBusy(false) }
  }

  return <Dialog title={`${item ? "Edit" : "New"} ${pipeline ? "pipeline" : "reference value"}`} onClose={() => { if (!busy) onClose() }}>
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Code" htmlFor={`${field}-code`} required>
            <Input id={`${field}-code`} required minLength={1} maxLength={30} value={code} readOnly={Boolean(item)} onChange={event => setCode(event.target.value)} />
          </FormField>
          <FormField label="Name" htmlFor={`${field}-name`} required>
            <Input id={`${field}-name`} required maxLength={100} value={name} onChange={event => setName(event.target.value)} />
          </FormField>
        </div>
        <FormField label="Description" htmlFor={`${field}-description`}>
          <Input id={`${field}-description`} maxLength={500} value={description} onChange={event => setDescription(event.target.value)} />
        </FormField>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={active} onChange={event => setActive(event.target.checked)} /> Active</label>
        {pipeline ? <div className="space-y-3">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={requiresFinalSelectionApproval} onChange={event => setRequiresFinalSelectionApproval(event.target.checked)} />
            Require centralized approval for final candidate selections
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={requiresOfferApproval} onChange={event => setRequiresOfferApproval(event.target.checked)} />
            Require centralized approval before issuing job offers
          </label>
          <FormField label="Add a stage" htmlFor={`${field}-stage`}>
            <SearchableSelect id={`${field}-stage`} value="" disabled={stageIds.length >= 40 || available.length === 0}
              onValueChange={nextValue => { if (nextValue) setStageIds([...stageIds, nextValue]) }}
              placeholder={available.length ? "Select a stage" : "No stages available"}
              options={available.map(stage => ({ value: stage.id, label: stage.name }))} />
          </FormField>
          <ol aria-label="Pipeline stage order" className="divide-y rounded-md border">
            {stageIds.map((id, index) => {
              const stage = stages.find(value => value.id === id)
              const label = stage?.name ?? "Unavailable stage"
              return <li key={id} className="flex flex-wrap items-center justify-between gap-2 p-2">
                <span className="text-sm">{index + 1}. {label}{stage && !stage.isActive ? " (inactive)" : ""}</span>
                <div className="flex gap-1">
                  <Button type="button" size="icon" variant="ghost" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp /></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Move ${label} down`} disabled={index === stageIds.length - 1} onClick={() => move(index, index + 1)}><ArrowDown /></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${label}`} onClick={() => setStageIds(stageIds.filter(stageId => stageId !== id))}><X /></Button>
                </div>
              </li>
            })}
          </ol>
        </div> : <FormField label="Sort order" htmlFor={`${field}-order`}>
          <Input id={`${field}-order`} required type="number" min={0} max={9999} value={order} onChange={event => setOrder(Number(event.target.value))} />
        </FormField>}
      </fieldset>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy || pipeline && stageIds.length === 0}>{busy ? "Saving…" : "Save"}</Button>
      </DialogActions>
    </form>
  </Dialog>
}
