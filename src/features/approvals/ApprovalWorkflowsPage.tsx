import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ListTree, Pencil, Plus, Route, Trash2 } from "lucide-react"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanies } from "@/features/organization/companies/company-api"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { HttpError } from "@/services/http"
import RoutePreviewDialog from "./RoutePreviewDialog"
import WorkflowForm from "./WorkflowForm"
import {
  completionRules, coverageModes, modes, workflowsApi, type DirectoryOption, type Workflow, type WorkflowDetails, type WorkflowOptions,
} from "./workflows-api"

const title = "Approval Workflows"
type OpenDialog = { kind: "new" | "preview" } | { kind: "view" | "edit"; id: string }

function EffectiveRange({ workflow }: { workflow: Workflow }) {
  return <span>{workflow.effectiveFrom} <span className="text-muted-foreground">through</span> {workflow.effectiveTo ?? "No expiry"}</span>
}

function DirectoryNames({ ids, options }: { ids: string[]; options: DirectoryOption[] }) {
  const names = new Map(options.map(option => [option.id, option]))
  return <ul className="mt-1 text-sm">
    {ids.map(id => {
      const option = names.get(id)
      return <li key={id}>{option ? option.name + " (" + option.code + ")" : "Unavailable selection " + id}</li>
    })}
  </ul>
}

function WorkflowDetailsDialog({ details, options, companyId, canManage, onEdit, onClose, onChanged }: {
  details: WorkflowDetails
  options: WorkflowOptions
  companyId: string
  canManage: boolean
  onEdit: () => void
  onClose: () => void
  onChanged: () => void
}) {
  const { workflow, coverageIds, maximumLevels, levels, rowVersion } = details
  const type = options.applicationTypes.find(value => value.code === workflow.applicationTypeCode)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function change(archive: boolean) {
    setBusy(true)
    setError("")
    try {
      if (archive) await workflowsApi.archive(workflow.id, rowVersion, companyId)
      else await workflowsApi.setStatus(workflow.id, !workflow.isActive, rowVersion, companyId)
      onChanged()
      if (archive) onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update the workflow.")
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title={workflow.name} onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-5">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Code</dt><dd>{workflow.code}</dd></div>
        <div><dt className="text-muted-foreground">Application type</dt><dd>{type?.name ?? workflow.applicationTypeCode}</dd></div>
        <div><dt className="text-muted-foreground">Version</dt><dd>{workflow.version}</dd></div>
        <div><dt className="text-muted-foreground">Status</dt><dd><DirectoryState active={workflow.isActive} /></dd></div>
        <div><dt className="text-muted-foreground">Approval mode</dt><dd>{modes[workflow.approvalMode]}</dd></div>
        <div><dt className="text-muted-foreground">Effective dates</dt><dd><EffectiveRange workflow={workflow} /></dd></div>
      </dl>
      <div className="border-t border-border pt-3">
        <h3 className="text-base font-medium">Coverage</h3>
        <p className="text-sm text-muted-foreground">{coverageModes[workflow.coverageMode]}</p>
        <DirectoryNames ids={coverageIds} options={workflow.coverageMode === 2 ? options.departments : options.employees} />
      </div>
      <div className="border-t border-border pt-3">
        <h3 className="text-base font-medium">Approval levels <span className="text-sm font-normal text-muted-foreground">({levels.length} of {maximumLevels})</span></h3>
        <ol className="mt-2 grid gap-2 sm:grid-cols-2">
          {levels.map(level => <li key={level.levelNumber} className="rounded-lg border border-border p-3 text-sm">
            <p className="font-medium">Level {level.levelNumber} · {level.name}</p>
            <p className="text-muted-foreground">{completionRules[level.completionRule]} · Self-approval {level.allowSelfApproval ? "allowed" : "off"}</p>
            <DirectoryNames ids={level.approverEmployeeIds} options={options.employees} />
          </li>)}
        </ol>
      </div>
      {confirmArchive && <Alert>Archive this workflow? It will stop routing new submissions. Existing approval history is retained.</Alert>}
      {error && <Alert variant="destructive">{error}</Alert>}
      {canManage && <DialogActions>
        {confirmArchive ? <>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmArchive(false)}>Cancel</Button>
          <Button type="button" variant="destructive" disabled={busy} onClick={() => void change(true)}>Archive workflow</Button>
        </> : <>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirmArchive(true)}>
            <Trash2 aria-hidden="true" /> Archive
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void change(false)}>
            {workflow.isActive ? "Deactivate" : "Activate"}
          </Button>
          <Button type="button" disabled={busy} onClick={onEdit}><Pencil aria-hidden="true" /> Edit</Button>
        </>}
      </DialogActions>}
    </div>
  </Dialog>
}

function CompanyWorkflows({ companyId }: { companyId: string }) {
  const [search, setSearch] = useState("")
  const [open, setOpen] = useState<OpenDialog>()
  const canManage = usePermission("approvals.workflows.manage")
  const companyName = useCompanies().data?.find(company => company.id === companyId)?.displayName
  const client = useQueryClient()
  const key = ["approvals", companyId]
  const list = useQuery({ queryKey: [...key, "list"], queryFn: ({ signal }) => workflowsApi.list(signal, companyId), retry: false })
  const options = useQuery({ queryKey: [...key, "options"], queryFn: ({ signal }) => workflowsApi.options(signal, companyId), retry: false })
  const selected = open && "id" in open ? open.id : undefined
  const details = useQuery({
    queryKey: [...key, "details", selected],
    enabled: !!selected,
    queryFn: ({ signal }) => workflowsApi.details(selected!, signal, companyId),
    retry: false,
  })
  const names = new Map(options.data?.applicationTypes.map(type => [type.code, type.name]))
  const rows = (list.data ?? []).filter(workflow =>
    [workflow.name, workflow.code, names.get(workflow.applicationTypeCode) ?? workflow.applicationTypeCode]
      .some(value => value.toLowerCase().includes(search.trim().toLowerCase())))
  const close = () => setOpen(undefined)
  const reload = () => { void client.invalidateQueries({ queryKey: key }) }

  return <div className="space-y-6">
    <PageHeader title={title} description={companyName
      ? "Configure approval rules and preview employee routes for " + companyName + "."
      : "Configure company approval rules and preview the route for an employee."} actions={<>
      <Button type="button" variant="outline" disabled={!options.data} onClick={() => setOpen({ kind: "preview" })}>
        <Route aria-hidden="true" /> Preview route
      </Button>
      {canManage && <Button type="button" disabled={!options.data} onClick={() => setOpen({ kind: "new" })}>
        <Plus aria-hidden="true" /> New workflow
      </Button>}
    </>} />
    {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
    <DirectorySurface title="Workflows" summary={list.data ? rows.length + " workflows" : undefined}
      toolbar={<SearchInput label="Search workflows" value={search} onChange={setSearch} />}>
      {list.isPending ? <LoadingState rows={3} className="p-5">Loading workflows…</LoadingState>
        : list.error ? <div className="p-5"><Alert variant="destructive">
          {list.error instanceof HttpError && list.error.status === 403 ? "You do not have workflow access in this company." : list.error.message}
        </Alert></div>
        : rows.length ? <DirectoryRows label="Approval workflows" rows={rows} columns={[
          { key: "name", label: "Workflow", primary: true, cell: workflow => <div>
            <span className="font-medium">{workflow.name}</span>
            <p className="text-xs text-muted-foreground">{workflow.code} · Version {workflow.version}</p>
          </div> },
          { key: "type", label: "Application", cell: workflow => names.get(workflow.applicationTypeCode) ?? workflow.applicationTypeCode },
          { key: "routing", label: "Routing", cell: workflow => <div>{coverageModes[workflow.coverageMode]}
            <p className="text-xs text-muted-foreground">{modes[workflow.approvalMode]}</p>
          </div> },
          { key: "date", label: "Effective dates", width: "11rem", cell: workflow => <EffectiveRange workflow={workflow} /> },
          { key: "status", label: "Status", width: "6rem", cell: workflow => <DirectoryState active={workflow.isActive} /> },
          { key: "actions", label: "Actions", actions: true, width: "5rem", cell: workflow =>
            <DirectoryActions label={workflow.name} onView={() => setOpen({ kind: "view", id: workflow.id })} actions={canManage
              ? [{ label: "Edit workflow", ariaLabel: "Edit " + workflow.name, icon: <Pencil />,
                onClick: () => setOpen({ kind: "edit", id: workflow.id }) }] : []} /> },
        ]} /> : <EmptyState icon={<ListTree />} title={search ? "No matching workflows" : "No approval workflows"} />}
    </DirectorySurface>
    {open?.kind === "preview" && options.data && <RoutePreviewDialog options={options.data} companyId={companyId} onClose={close} />}
    {open?.kind === "new" && options.data && <WorkflowForm options={options.data} companyId={companyId} onClose={close} onSaved={saved => {
      reload()
      setOpen({ kind: "view", id: saved.workflow.id })
    }} />}
    {selected && (!details.data || !options.data) && <Dialog title="Workflow details" onClose={close}>
      {details.error || options.error ? <Alert variant="destructive">{details.error?.message ?? options.error?.message}</Alert>
        : <LoadingState className="p-0">Loading workflow…</LoadingState>}
    </Dialog>}
    {open?.kind === "view" && details.data && options.data && <WorkflowDetailsDialog key={details.data.rowVersion}
      details={details.data} options={options.data} companyId={companyId} canManage={canManage} onEdit={() => setOpen({ kind: "edit", id: open.id })}
      onClose={close} onChanged={reload} />}
    {open?.kind === "edit" && canManage && details.data && options.data && <WorkflowForm
      details={details.data} options={options.data} companyId={companyId} onClose={close} onSaved={saved => {
        client.setQueryData([...key, "details", saved.workflow.id], saved)
        reload()
        setOpen({ kind: "view", id: saved.workflow.id })
      }} />}
  </div>
}

export default function ApprovalWorkflowsPage() {
  const companies = useCompanyIds()
  const writeCompany = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const companyId = companies.length === 1 ? companies[0] : writeCompany
  if (companyId && companies.includes(companyId)) return <CompanyWorkflows key={generation} companyId={companyId} />
  return <div className="space-y-6">
    <PageHeader title={title} />
    <Alert>Select a company for changes in the company selector to manage or preview its approval workflows.</Alert>
  </div>
}
