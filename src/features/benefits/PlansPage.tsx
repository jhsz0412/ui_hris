import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface, DirectoryState } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { CategoryEditor, TypeEditor } from "./BenefitReferences"
import { EligibilityExceptionsDialog, EligibilityPreviewDialog } from "./EligibilityDialogs"
import { PlanEditor, RevisionSummary } from "./PlanEditor"
import {
  ADMINISTRATION_METHODS,
  PLAN_STATUS_LABELS,
  benefitsApi as api,
  type BenefitCategory,
  type BenefitPlan,
  type BenefitPlanDefinition,
  type BenefitPlanOptions,
  type BenefitType,
} from "./benefits-api"

type Editor =
  | { kind: "plan"; record?: BenefitPlan; readOnly?: boolean }
  | { kind: "preview"; record: BenefitPlan }
  | { kind: "exceptions"; record: BenefitPlan }
  | { kind: "history"; record: BenefitPlan }
  | { kind: "category"; record?: BenefitCategory }
  | { kind: "type"; record?: BenefitType }

export default function PlansPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const manage = usePermission("benefits.plans.manage")
  const employeesRead = usePermission("benefits.employees.read")
  const employeesManage = usePermission("benefits.employees.manage")

  return <div className="space-y-6">
    <PageHeader title="Benefit Plans" description="Configure company benefit categories, types, plans and published revisions." />
    {company ? <Workspace key={company + ":" + generation} company={company} manage={manage && company === writable}
      employeesRead={employeesRead} employeesManage={employeesManage && company === writable} />
      : <Alert>Select one company to view its benefit plans.</Alert>}
  </div>
}

function Workspace({ company, manage, employeesRead, employeesManage }: {
  company: string
  manage: boolean
  employeesRead: boolean
  employeesManage: boolean
}) {
  const [editor, setEditor] = useState<Editor | null>(null)
  const client = useQueryClient()
  const key = ["benefits", company, "plans"]
  const plans = useQuery({ queryKey: key, queryFn: ({ signal }) => api.plans(company, signal) })
  const options = useQuery({
    queryKey: [...key, "options"],
    queryFn: ({ signal }) => api.planOptions(company, signal),
  })
  const refresh = () => client.invalidateQueries({ queryKey: key })
  const status = useMutation({
    mutationFn: ({ plan, action }: { plan: BenefitPlan; action: "publish" | "deactivate" }) =>
      api.changePlanStatus(company, plan, action),
    onSuccess: refresh,
  })
  const closeAndRefresh = async () => {
    setEditor(null)
    await refresh()
  }
  const error = plans.error || options.error || status.error
  const categories = options.data?.categories ?? []
  const types = options.data?.types ?? []
  const providers = options.data?.providers ?? []

  return <>
    {error && <Alert variant="destructive">{error.message}</Alert>}
    <DirectorySurface title="Benefit plans" toolbar={manage && <Button onClick={() => setEditor({ kind: "plan" })}>New plan</Button>}>
      {plans.isPending ? <LoadingState rows={3}>Loading benefit plans…</LoadingState>
        : plans.data?.length ? <DirectoryRows label="Benefit plans" rows={plans.data} columns={[
          { key: "name", label: "Plan", sortValue: row => row.definition.name, primary: true, cell: row => <>{row.definition.name}<div className="text-muted-foreground">{row.code}</div></> },
          { key: "category", label: "Category", cell: row => categories.find(x => x.id === row.definition.categoryId)?.name ?? "—" },
          { key: "type", label: "Benefit type", cell: row => types.find(x => x.id === row.definition.benefitTypeId)?.name ?? "—" },
          { key: "provider", label: "Provider", cell: row => providers.find(x => x.id === row.definition.providerId)?.name ?? "—" },
          { key: "status", label: "Status", cell: row => PLAN_STATUS_LABELS[row.status] },
          { key: "revision", label: "Published revision", cell: row => row.publishedRevision || "—" },
          { key: "actions", label: "Actions", actions: true, cell: row => <div className="flex flex-wrap gap-1">
            <Button variant="outline" onClick={() => setEditor({ kind: "plan", record: row, readOnly: !manage })}>
              {manage ? "Edit" : "View"}
            </Button>
            <Button variant="outline" onClick={() => setEditor({ kind: "preview", record: row })}>Preview eligibility</Button>
            {employeesRead && <Button variant="outline" onClick={() => setEditor({ kind: "exceptions", record: row })}>Exceptions</Button>}
            {row.publishedRevision > 0 && <Button variant="outline" onClick={() => setEditor({ kind: "history", record: row })}>History</Button>}
            {manage && row.status === 1 && <Button disabled={status.isPending} onClick={() => status.mutate({ plan: row, action: "publish" })}>Publish</Button>}
            {manage && row.status !== 3 && <Button variant="outline" disabled={status.isPending}
              onClick={() => status.mutate({ plan: row, action: "deactivate" })}>Deactivate</Button>}
          </div> },
        ]} /> : !plans.error && <div className="p-4"><EmptyState title="No benefit plans." /></div>}
    </DirectorySurface>
    <DirectorySurface title="Benefit categories" toolbar={manage && <Button onClick={() => setEditor({ kind: "category" })}>New category</Button>}>
      {options.isPending ? <LoadingState rows={3}>Loading benefit categories…</LoadingState>
        : categories.length ? <DirectoryRows label="Benefit categories" rows={categories} columns={[
          { key: "name", label: "Category", sortValue: row => row.name, primary: true, cell: row => row.name },
          { key: "code", label: "Code", cell: row => row.code },
          { key: "order", label: "Sort order", cell: row => row.sortOrder },
          { key: "active", label: "Active", cell: row => <DirectoryState active={row.isActive} /> },
          { key: "actions", label: "Actions", actions: true, cell: row => manage && <Button variant="outline"
            onClick={() => setEditor({ kind: "category", record: row })}>Edit</Button> },
        ]} /> : !options.error && <div className="p-4"><EmptyState title="No benefit categories." /></div>}
    </DirectorySurface>
    <DirectorySurface title="Benefit types" toolbar={manage && <Button onClick={() => setEditor({ kind: "type" })}>New type</Button>}>
      {options.isPending ? <LoadingState rows={3}>Loading benefit types…</LoadingState>
        : types.length ? <DirectoryRows label="Benefit types" rows={types} columns={[
          { key: "name", label: "Type", sortValue: row => row.name, primary: true, cell: row => row.name },
          { key: "code", label: "Code", cell: row => row.code },
          { key: "method", label: "Administration method", cell: row => ADMINISTRATION_METHODS[row.administrationMethod] },
          { key: "active", label: "Active", cell: row => <DirectoryState active={row.isActive} /> },
          { key: "actions", label: "Actions", actions: true, cell: row => manage && <Button variant="outline"
            onClick={() => setEditor({ kind: "type", record: row })}>Edit</Button> },
        ]} /> : !options.error && <div className="p-4"><EmptyState title="No benefit types." /></div>}
    </DirectorySurface>
    {editor?.kind === "plan" && <Dialog title={editor.record?.definition.name ?? "New benefit plan"} size="xl" onClose={() => setEditor(null)}>
      {options.error ? <ErrorState className="p-4" message={options.error.message} onRetry={() => void options.refetch()} />
        : options.data ? <PlanEditorBody company={company} plan={editor.record} options={options.data}
          readOnly={editor.readOnly} save={async (code, definition) => {
            await api.savePlan(company, code, definition, editor.record)
            await closeAndRefresh()
          }} /> : <LoadingState className="p-0">Loading plan options…</LoadingState>}
    </Dialog>}
    {editor?.kind === "preview" && <EligibilityPreviewDialog company={company} plan={editor.record}
      onClose={() => setEditor(null)} />}
    {editor?.kind === "exceptions" && <EligibilityExceptionsDialog company={company} plan={editor.record}
      manage={employeesManage} onClose={() => setEditor(null)} />}
    {editor?.kind === "history" && <Dialog title="Published revisions" size="lg" onClose={() => setEditor(null)}>
      <RevisionHistory company={company} record={editor.record} options={options.data} />
    </Dialog>}
    {editor?.kind === "category" && <Dialog title={editor.record?.name ?? "New benefit category"} size="lg" onClose={() => setEditor(null)}>
      <CategoryEditor category={editor.record} save={async input => {
        await api.saveCategory(company, input, editor.record)
        await closeAndRefresh()
      }} />
    </Dialog>}
    {editor?.kind === "type" && <Dialog title={editor.record?.name ?? "New benefit type"} size="lg" onClose={() => setEditor(null)}>
      <TypeEditor type={editor.record} save={async input => {
        await api.saveType(company, input, editor.record)
        await closeAndRefresh()
      }} />
    </Dialog>}
  </>
}

function PlanEditorBody({ company, plan, options, readOnly, save }: {
  company: string
  plan?: BenefitPlan
  options: BenefitPlanOptions
  readOnly?: boolean
  save: (code: string, definition: BenefitPlanDefinition) => Promise<void>
}) {
  const directory = useQuery({
    queryKey: ["benefits", company, "eligibility-options"],
    queryFn: ({ signal }) => api.eligibilityOptions(company, signal),
  })
  if (directory.error) return <Alert variant="destructive">{directory.error.message}</Alert>
  if (directory.isPending) return <LoadingState className="p-0">Loading eligibility options…</LoadingState>
  return <PlanEditor plan={plan} options={options} directory={directory.data} readOnly={readOnly} save={save} />
}

function RevisionHistory({ company, record, options }: {
  company: string
  record: BenefitPlan
  options?: Awaited<ReturnType<typeof api.planOptions>>
}) {
  const history = useQuery({
    queryKey: ["benefits", company, "plans", record.id, "revisions"],
    queryFn: ({ signal }) => api.revisions(company, record.id, signal),
  })
  if (history.error) return <Alert variant="destructive">{history.error.message}</Alert>
  if (history.isPending) return <LoadingState className="p-0">Loading revisions…</LoadingState>
  if (!history.data.length) return <p>No published revisions.</p>
  return <div className="space-y-3">{history.data.map(revision => <details key={revision.number} className="rounded-lg border p-3">
    <summary>Revision {revision.number} · {new Date(revision.publishedAtUtc).toLocaleDateString()}</summary>
    <RevisionSummary revision={revision} options={options} />
  </details>)}</div>
}
