import { LoadingState } from "@/components/ui/loading-state"
import { DialogActions } from "@/components/ui/dialog-actions"
import { useId, useState, type FormEvent, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Pencil, Plus, Power, PowerOff } from "lucide-react"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanies } from "@/features/organization/companies/company-api"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { HttpError } from "@/services/http"
import {
  personnelApi,
  type PersonnelReferenceKind,
  type PersonnelReferenceType,
  type PersonnelReferenceTypePayload,
} from "./personnel-api"

export function ReferenceTypeFormDialog({ kind, itemLabel, item, companyId, onClose, onSaved }: {
  kind: PersonnelReferenceKind
  itemLabel: string
  item?: PersonnelReferenceType
  companyId: string
  onClose: () => void
  onSaved: (item: PersonnelReferenceType) => void
}) {
  const prefix = useId()
  const [code, setCode] = useState(item?.code ?? "")
  const [name, setName] = useState(item?.name ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [isActive, setIsActive] = useState(item?.isActive ?? true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const capitalised = itemLabel.charAt(0).toUpperCase() + itemLabel.slice(1)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    const trimmedCode = code.trim()
    const trimmedName = name.trim()
    const trimmedDescription = description.trim()
    if (!trimmedCode || !trimmedName) return setError("Code and name are required.")
    if (trimmedCode.length > 30) return setError("Code must be at most 30 characters.")
    if (trimmedName.length > 100) return setError("Name must be at most 100 characters.")
    if (trimmedDescription.length > 500) return setError("Description must be at most 500 characters.")
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(trimmedCode)) {
      return setError("Code may contain only letters, digits, hyphens, underscores or dots, and must start with a letter or digit.")
    }
    const payload: PersonnelReferenceTypePayload = {
      code: trimmedCode,
      name: trimmedName,
      description: trimmedDescription || null,
      isActive,
      rowVersion: item?.rowVersion,
    }
    setBusy(true)
    try {
      onSaved(await personnelApi.save(kind, payload, item?.id, companyId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the " + itemLabel + ".")
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title={item ? "Edit " + itemLabel : "New " + itemLabel} size="lg"
    onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-5" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Code" htmlFor={prefix + "code"} required>
          <Input id={prefix + "code"} value={code} maxLength={30} disabled={busy} required
            onChange={event => setCode(event.target.value)} />
        </FormField>
        <FormField label="Name" htmlFor={prefix + "name"} required>
          <Input id={prefix + "name"} value={name} maxLength={100} disabled={busy} required
            onChange={event => setName(event.target.value)} />
        </FormField>
        <FormField label="Description" htmlFor={prefix + "description"} className="sm:col-span-2">
          <Input id={prefix + "description"} value={description} maxLength={500} disabled={busy}
            onChange={event => setDescription(event.target.value)} />
        </FormField>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={isActive} disabled={busy} onChange={event => setIsActive(event.target.checked)} />
        <span>Active</span>
      </label>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : item ? "Save " + itemLabel : capitalised}
        </Button>
      </DialogActions>
    </form>
  </Dialog>
}

export function ReferenceTypeDetailsDialog({ item, canManage, busy, onEdit, onToggleStatus, onClose }: {
  item: PersonnelReferenceType
  canManage: boolean
  busy: boolean
  onEdit: () => void
  onToggleStatus: () => void
  onClose: () => void
}) {
  return <Dialog title={item.name} onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-5">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Code</dt><dd>{item.code}</dd></div>
        <div><dt className="text-muted-foreground">Status</dt><dd><DirectoryState active={item.isActive} /></dd></div>
        {item.description && <div className="sm:col-span-2">
          <dt className="text-muted-foreground">Description</dt><dd>{item.description}</dd></div>}
      </dl>
      <DialogActions>
        {canManage && <>
          <Button type="button" variant="outline" disabled={busy} onClick={onToggleStatus}>
            {item.isActive ? <PowerOff aria-hidden="true" /> : <Power aria-hidden="true" />}
            {item.isActive ? "Deactivate" : "Activate"}
          </Button>
          <Button type="button" disabled={busy} onClick={onEdit}>
            <Pencil aria-hidden="true" /> Edit
          </Button>
        </>}
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button>
      </DialogActions>
    </div>
  </Dialog>
}

function CompanyReferenceTypes({ kind, title, description, itemLabel, pluralLabel, managePermission, icon, companyId }: {
  kind: PersonnelReferenceKind
  title: string
  description: string
  itemLabel: string
  pluralLabel: string
  managePermission: string
  icon: ReactNode
  companyId: string
}) {
  const [search, setSearch] = useState("")
  const [notify, setNotify] = useState("")
  const [actionError, setActionError] = useState("")
  const [form, setForm] = useState<{ item?: PersonnelReferenceType } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const canManage = usePermission(managePermission)
  const client = useQueryClient()
  const companyName = useCompanies().data?.find(company => company.id === companyId)?.displayName
  const key = ["personnel", kind, companyId]
  const list = useQuery({ queryKey: key, queryFn: ({ signal }) => personnelApi.list(kind, signal, companyId), retry: false })
  const term = search.trim().toLowerCase()
  const items = list.data ?? []
  const rows = items.filter(item => [item.code, item.name, item.description ?? ""]
    .some(value => value.toLowerCase().includes(term)))
  const selected = viewId ? items.find(item => item.id === viewId) : undefined
  const capitalisedPlural = pluralLabel.charAt(0).toUpperCase() + pluralLabel.slice(1)

  function reload() { void client.invalidateQueries({ queryKey: key }) }
  function flash(message: string) { setActionError(""); setNotify(message) }

  async function toggleStatus(item: PersonnelReferenceType) {
    setBusy(true)
    setActionError("")
    setNotify("")
    try {
      const updated = await personnelApi.setStatus(kind, item.id, !item.isActive, item.rowVersion, companyId)
      flash(itemLabel.charAt(0).toUpperCase() + itemLabel.slice(1) + ' "' + updated.name + '" ' +
        (updated.isActive ? "activated" : "deactivated") + ".")
      reload()
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Unable to update the " + itemLabel + ".")
    } finally {
      setBusy(false)
    }
  }

  return <div className="space-y-6">
    <PageHeader title={title} description={companyName
      ? description + " " + companyName + "."
      : description} actions={canManage && <Button type="button" onClick={() => setForm({})}>
      <Plus aria-hidden="true" /> New {itemLabel}
    </Button>} />
    {notify && <Alert variant="success" role="status">{notify}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}
    <DirectorySurface title={capitalisedPlural} summary={list.data ? rows.length + " " + pluralLabel : undefined}
      toolbar={<SearchInput label={"Search " + pluralLabel} value={search} onChange={setSearch} />}>
      {list.isPending ? <LoadingState rows={3}>Loading {pluralLabel}…</LoadingState>
        : list.error ? <div className="p-5"><Alert variant="destructive">
          {list.error instanceof HttpError && list.error.status === 403
            ? "You do not have access to " + pluralLabel + " in this company." : list.error.message}
        </Alert></div>
        : rows.length ? <DirectoryRows label={capitalisedPlural} rows={rows} columns={[
          { key: "name", label: "Name", primary: true, cell: item => <div>
            <span className="font-medium">{item.name}</span>
            <p className="text-xs text-muted-foreground">{item.code}{item.description ? " · " + item.description : ""}</p>
          </div> },
          { key: "status", label: "Status", width: "6rem", cell: item => <DirectoryState active={item.isActive} /> },
          { key: "actions", label: "Actions", actions: true, width: "5rem", cell: item =>
            <DirectoryActions label={item.name} onView={() => { setNotify(""); setActionError(""); setViewId(item.id) }}
              actions={canManage ? [{ label: "Edit " + itemLabel, ariaLabel: "Edit " + item.name, icon: <Pencil />,
                onClick: () => { setNotify(""); setActionError(""); setViewId(null); setForm({ item }) } }] : []} /> },
        ]} /> : <EmptyState icon={icon} title={search ? "No matching " + pluralLabel : "No " + pluralLabel}
          description={search ? "Try adjusting your search." : "Create a " + itemLabel + " to get started."} />}
    </DirectorySurface>
    {form && <ReferenceTypeFormDialog key={form.item?.id ?? "new"} kind={kind} itemLabel={itemLabel} item={form.item}
      companyId={companyId} onClose={() => setForm(null)} onSaved={saved => {
        flash(itemLabel.charAt(0).toUpperCase() + itemLabel.slice(1) + ' "' + saved.name + '" saved.')
        reload()
        setForm(null)
        setViewId(saved.id)
      }} />}
    {selected && <ReferenceTypeDetailsDialog key={selected.id + selected.rowVersion} item={selected}
      canManage={canManage} busy={busy}
      onEdit={() => { setViewId(null); setForm({ item: selected }) }}
      onToggleStatus={() => void toggleStatus(selected)}
      onClose={() => setViewId(null)} />}
  </div>
}

export function ReferenceTypesPage({ kind, title, description, itemLabel, pluralLabel, managePermission, icon }: {
  kind: PersonnelReferenceKind
  title: string
  description: string
  itemLabel: string
  pluralLabel: string
  managePermission: string
  icon: ReactNode
}) {
  const companies = useCompanyIds()
  const writeCompany = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const companyId = companies.length === 1 ? companies[0] : writeCompany
  if (companyId && companies.includes(companyId)) {
    return <CompanyReferenceTypes key={companyId + ":" + generation} kind={kind} title={title} description={description}
      itemLabel={itemLabel} pluralLabel={pluralLabel} managePermission={managePermission}
      icon={icon} companyId={companyId} />
  }
  return <div className="space-y-6">
    <PageHeader title={title} />
    <Alert>Select a company in the company selector to view or manage its {pluralLabel}.</Alert>
  </div>
}
