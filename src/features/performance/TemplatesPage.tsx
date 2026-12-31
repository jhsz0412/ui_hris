import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { TemplateEditor } from "./TemplateEditor"
import { ScaleEditor, TypeEditor } from "./TemplateReferences"
import { templatesApi as api, type EvaluationTemplate, type EvaluationType, type RatingScale } from "./templates-api"

type Editor =
  | { kind: "template"; record?: EvaluationTemplate }
  | { kind: "history"; record: EvaluationTemplate }
  | { kind: "scale"; record?: RatingScale }
  | { kind: "type"; record?: EvaluationType }

export default function TemplatesPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const manage = usePermission("performance.templates.manage")

  return <div className="space-y-6">
    <PageHeader title="Evaluation Templates" />
    {company ? <Workspace key={company + ":" + generation} company={company} manage={manage && company === writable} />
      : <Alert>Select one company to view its evaluation templates.</Alert>}
  </div>
}

function Workspace({ company, manage }: { company: string; manage: boolean }) {
  const [editor, setEditor] = useState<Editor | null>(null)
  const client = useQueryClient()
  const key = ["performance", company, "templates"]
  const templates = useQuery({ queryKey: key, queryFn: ({ signal }) => api.templates(company, signal) })
  const scales = useQuery({ queryKey: [...key, "scales"], queryFn: ({ signal }) => api.scales(company, signal) })
  const types = useQuery({ queryKey: [...key, "types"], queryFn: ({ signal }) => api.types(company, signal) })
  const options = useQuery({
    queryKey: [...key, "options"], enabled: editor?.kind === "template" && manage,
    queryFn: ({ signal }) => api.options(company, signal),
  })
  const refresh = () => client.invalidateQueries({ queryKey: key })
  const status = useMutation({
    mutationFn: ({ template, action }: { template: EvaluationTemplate; action: "publish" | "deactivate" }) =>
      api.changeStatus(company, template, action),
    onSuccess: refresh,
  })
  const closeAndRefresh = async () => {
    setEditor(null)
    await refresh()
  }
  const error = templates.error || scales.error || types.error || status.error

  return <>
    {error && <Alert variant="destructive">{error.message}</Alert>}
    <DirectorySurface title="Templates" toolbar={manage && <Button onClick={() => setEditor({ kind: "template" })}>New template</Button>}>
      {templates.isPending ? <LoadingState rows={3}>Loading templates…</LoadingState>
        : templates.data?.length ? <DirectoryRows label="Evaluation templates" rows={templates.data} columns={[
          { key: "name", label: "Template", sortValue: row => row.definition.name, primary: true, cell: row => <>{row.definition.name}<div className="text-muted-foreground">{row.code}</div></> },
          { key: "type", label: "Evaluation type", cell: row => types.data?.find(x => x.id === row.definition.evaluationTypeId)?.name },
          { key: "status", label: "Status", cell: row => ["", "Draft", "Published", "Inactive"][row.status] },
          { key: "revision", label: "Published revision", cell: row => row.publishedRevision || "—" },
          { key: "actions", label: "Actions", actions: true, cell: row => <div className="flex flex-wrap gap-1">
            <Button variant="outline" onClick={() => setEditor({ kind: "template", record: row })}>{manage ? "Edit" : "View"}</Button>
            {row.publishedRevision > 0 && <Button variant="outline" onClick={() => setEditor({ kind: "history", record: row })}>History</Button>}
            {manage && row.status === 1 && <Button disabled={status.isPending} onClick={() => status.mutate({ template: row, action: "publish" })}>Publish</Button>}
            {manage && row.status !== 3 && <Button variant="outline" disabled={status.isPending}
              onClick={() => status.mutate({ template: row, action: "deactivate" })}>Deactivate</Button>}
          </div> },
        ]} /> : !templates.error && <div className="p-4"><EmptyState title="No evaluation templates." /></div>}
    </DirectorySurface>
    <DirectorySurface title="Rating scales" toolbar={manage && <Button onClick={() => setEditor({ kind: "scale" })}>New scale</Button>}>
      {scales.data && <DirectoryRows label="Rating scales" rows={scales.data} columns={[
        { key: "name", label: "Scale", primary: true, cell: row => row.name },
        { key: "levels", label: "Rating levels", cell: row => row.ratings.levels.length },
        { key: "action", label: "Actions", actions: true, cell: row => <Button variant="outline"
          onClick={() => setEditor({ kind: "scale", record: row })}>{manage ? "Edit" : "View"}</Button> },
      ]} />}
    </DirectorySurface>
    <DirectorySurface title="Evaluation types" toolbar={manage && <Button onClick={() => setEditor({ kind: "type" })}>New type</Button>}>
      {types.data && <DirectoryRows label="Evaluation types" rows={types.data} columns={[
        { key: "name", label: "Type", primary: true, cell: row => row.name },
        { key: "code", label: "Code", cell: row => row.code },
        { key: "action", label: "Actions", actions: true, cell: row => manage && <Button variant="outline"
          onClick={() => setEditor({ kind: "type", record: row })}>Edit</Button> },
      ]} />}
    </DirectorySurface>
    {editor?.kind === "template" && <Dialog title={editor.record?.definition.name ?? "New evaluation template"} size="xl" onClose={() => setEditor(null)}>
      {!manage && editor.record ? <TemplateSummary definition={editor.record.definition} />
        : options.error ? <ErrorState className="p-4" message={options.error.message} onRetry={() => void options.refetch()} />
        : options.data && types.data && scales.data ? <TemplateEditor template={editor.record} options={options.data}
          types={types.data} scales={scales.data} save={async (code, definition) => {
            await api.saveTemplate(company, code, definition, editor.record)
            await closeAndRefresh()
          }} /> : <LoadingState className="p-0">Loading template options…</LoadingState>}
    </Dialog>}
    {editor?.kind === "history" && <Dialog title="Published revisions" size="lg" onClose={() => setEditor(null)}>
      <RevisionHistory company={company} record={editor.record} />
    </Dialog>}
    {editor?.kind === "scale" && <Dialog title={editor.record?.name ?? "New rating scale"} size="lg" onClose={() => setEditor(null)}>
      <ScaleEditor scale={editor.record} manage={manage} save={async (code, name, ratings) => {
        await api.saveScale(company, code, name, ratings, editor.record)
        await closeAndRefresh()
      }} />
    </Dialog>}
    {editor?.kind === "type" && <Dialog title={editor.record?.name ?? "New evaluation type"} onClose={() => setEditor(null)}>
      <TypeEditor type={editor.record} save={async (code, name) => {
        await api.saveType(company, code, name, editor.record)
        await closeAndRefresh()
      }} />
    </Dialog>}
  </>
}

function RevisionHistory({ company, record }: { company: string; record: EvaluationTemplate }) {
  const history = useQuery({
    queryKey: ["performance", company, "templates", record.id, "history"],
    queryFn: ({ signal }) => api.revisions(company, record.id, signal),
  })
  if (history.error) return <Alert variant="destructive">{history.error.message}</Alert>
  if (history.isPending) return <LoadingState className="p-0">Loading revisions…</LoadingState>
  return <div className="space-y-3">{history.data.map(revision => <details key={revision.number} className="rounded-lg border p-3">
    <summary>Revision {revision.number} · {new Date(revision.publishedAtUtc).toLocaleDateString()}</summary>
    <p className="my-2">{revision.evaluationTypeName} · {revision.ratingScaleName}</p>
    <TemplateSummary definition={revision.definition} />
    <p className="mt-2 font-medium">Classifications</p>
    <ul className="list-disc pl-5">{revision.ratings.thresholds.map(t => <li key={t.minimum}>{t.minimum} · {t.label}</li>)}</ul>
  </details>)}</div>
}

export function TemplateSummary({ definition }: { definition: EvaluationTemplate["definition"] }) {
  return <div className="space-y-3">
    {definition.description && <p>{definition.description}</p>}
    <p>Self-assessment {definition.requiresSelfAssessment ? "required" : "optional"} · Final review {definition.requiresFinalReview ? "required" : "optional"}</p>
    {definition.requiresCentralApproval && <p>Centralized approval required</p>}
    <ol className="list-decimal space-y-2 pl-5">{definition.categories.map((category, i) => <li key={i}>
      <p className="font-medium">{category.name} · {category.weight}%</p>
      <ul className="list-disc pl-5">{category.criteria.map((criterion, j) => <li key={j}>
        {criterion.name} · {criterion.weight}%<p className="text-muted-foreground">{criterion.expectations}</p>
        {criterion.instructions && <p className="text-muted-foreground">{criterion.instructions}</p>}
      </li>)}</ul>
    </li>)}</ol>
  </div>
}
