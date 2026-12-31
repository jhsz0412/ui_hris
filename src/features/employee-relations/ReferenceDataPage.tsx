import { LoadingState } from "@/components/ui/loading-state"
import { DialogActions } from "@/components/ui/dialog-actions"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, Tags } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import {
  employeeRelationsApi,
  type EmployeeRelationsReference,
  type EmployeeRelationsReferenceKind,
  type EmployeeRelationsReferencePayload,
} from "./employee-relations-api"

const kinds: { kind: EmployeeRelationsReferenceKind; label: string }[] = [
  { kind: "incident-types", label: "Incident Types" },
  { kind: "violation-classifications", label: "Violation Classifications" },
  { kind: "severity-levels", label: "Severity Levels" },
  { kind: "disciplinary-action-types", label: "Disciplinary Action Types" },
  { kind: "case-closure-reasons", label: "Case Closure Reasons" },
]

export default function ReferenceDataPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const canManage = usePermission("employee-relations.references.manage")
  const client = useQueryClient()
  const [kind, setKind] = useState<EmployeeRelationsReferenceKind>("incident-types")
  const [search, setSearch] = useState("")
  const [form, setForm] = useState<EmployeeRelationsReference | "new" | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const query = useQuery({
    queryKey: ["employee-relations-reference-data", kind, companyId],
    enabled: Boolean(companyId),
    queryFn: ({ signal }) => employeeRelationsApi.list(kind, companyId!, signal),
  })
  const label = kinds.find(item => item.kind === kind)?.label ?? "Reference Data"
  const rows = (query.data ?? []).filter(item =>
    [item.code, item.name, item.description ?? ""].some(value =>
      value.toLowerCase().includes(search.trim().toLowerCase())))

  async function toggle(item: EmployeeRelationsReference) {
    if (!companyId) return
    setBusy(true); setError("")
    try {
      await employeeRelationsApi.setStatus(kind, item.id, !item.isActive, item.rowVersion, companyId)
      await client.invalidateQueries({ queryKey: ["employee-relations-reference-data", kind, companyId] })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update reference data.")
    } finally { setBusy(false) }
  }

  if (!companyId) {
    return <div className="space-y-6"><PageHeader title="Employee Relations Reference Data" />
      <Alert>Select a company in the company selector to view or manage reference data.</Alert></div>
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Employee Relations Reference Data"
        description="Configure company-scoped incident, violation, severity, action and closure values."
        actions={canManage && <Button type="button" onClick={() => setForm("new")}><Plus /> New value</Button>} />
      <DirectorySurface title={label}
        toolbar={
          <div className="grid gap-3 sm:grid-cols-2">
            <Select aria-label="Reference type" value={kind} onChange={event => {
              setKind(event.target.value as EmployeeRelationsReferenceKind)
              setSearch("")
              setForm(null)
            }}>
              {kinds.map(item => <option key={item.kind} value={item.kind}>{item.label}</option>)}
            </Select>
            <SearchInput label={`Search ${label}`} value={search} onChange={setSearch} />
          </div>
        }>
        {query.isPending ? <LoadingState rows={3}>Loading {label.toLowerCase()}…</LoadingState>
          : query.error ? <div className="p-5"><Alert variant="destructive">{query.error.message}</Alert></div>
          : rows.length ? (
            <DirectoryRows label={label} rows={rows} columns={[
              { key: "name", label: "Name", primary: true, cell: item => <div>
                <div className="font-medium">{item.name}</div>
                <div className="text-xs text-muted-foreground">{item.code}{item.description ? ` · ${item.description}` : ""}</div>
              </div> },
              { key: "status", label: "Status", width: "7rem", cell: item => <DirectoryState active={item.isActive} /> },
              { key: "actions", label: "Actions", actions: true, width: "12rem", cell: item => canManage
                ? <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => setForm(item)}>Edit</Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void toggle(item)}>
                      {item.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                : null },
            ]} />
          ) : <EmptyState icon={<Tags />} title={`No ${label.toLowerCase()}`} description="Create a value or adjust your search." />}
      </DirectorySurface>
      {error && <Alert variant="destructive">{error}</Alert>}
      {form && <ReferenceForm kind={kind} companyId={companyId} item={form === "new" ? undefined : form}
        busy={busy} onClose={() => setForm(null)} onSaved={async () => {
          await client.invalidateQueries({ queryKey: ["employee-relations-reference-data", kind, companyId] })
          setForm(null)
        }} />}
    </div>
  )
}

function ReferenceForm({ kind, companyId, item, busy, onClose, onSaved }: {
  kind: EmployeeRelationsReferenceKind
  companyId: string
  item?: EmployeeRelationsReference
  busy: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const [code, setCode] = useState(item?.code ?? "")
  const [name, setName] = useState(item?.name ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [isActive, setIsActive] = useState(item?.isActive ?? true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function save(event: FormEvent) {
    event.preventDefault()
    const trimmedCode = code.trim()
    const trimmedName = name.trim()
    if (!trimmedCode || !trimmedName) return setError("Code and name are required.")
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(trimmedCode)) return setError("Enter a valid code.")
    if (trimmedCode.length > 30 || trimmedName.length > 100 || description.trim().length > 500)
      return setError("Check code, name and description lengths.")
    const payload: EmployeeRelationsReferencePayload = {
      code: trimmedCode,
      name: trimmedName,
      description: description.trim() || null,
      isActive,
      rowVersion: item?.rowVersion,
    }
    setSaving(true); setError("")
    try {
      await employeeRelationsApi.save(kind, payload, companyId, item?.id)
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save reference data.")
    } finally { setSaving(false) }
  }

  return (
    <Dialog title={item ? "Edit reference value" : "New reference value"} onClose={() => { if (!saving && !busy) onClose() }}>
      <form className="space-y-4" onSubmit={save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Code" htmlFor="er-code" required>
            <Input id="er-code" required maxLength={30} value={code} disabled={saving} onChange={event => setCode(event.target.value)} />
          </FormField>
          <FormField label="Name" htmlFor="er-name" required>
            <Input id="er-name" required maxLength={100} value={name} disabled={saving} onChange={event => setName(event.target.value)} />
          </FormField>
        </div>
        <FormField label="Description" htmlFor="er-description">
          <Input id="er-description" maxLength={500} value={description} disabled={saving} onChange={event => setDescription(event.target.value)} />
        </FormField>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={isActive} disabled={saving} onChange={event => setIsActive(event.target.checked)} /> Active</label>
        {error && <Alert variant="destructive">{error}</Alert>}
        <DialogActions>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
