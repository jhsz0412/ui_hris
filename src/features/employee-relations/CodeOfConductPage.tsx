import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { BookOpen, Plus } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import {
  codeOfConductApi,
  type ConductPolicy,
  type ViolationCategory,
  type PolicyOffense,
} from "./code-of-conduct-api"

type Tab = "policies" | "categories" | "offenses"

export default function CodeOfConductPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const canManage = usePermission("employee-relations.policies.manage")
  const client = useQueryClient()
  const companyId = companyIds.length === 1 ? companyIds[0] : writeCompanyId
  const [tab, setTab] = useState<Tab>("policies")
  const [search, setSearch] = useState("")
  const [policyForm, setPolicyForm] = useState<ConductPolicy | "new" | null>(null)
  const [categoryForm, setCategoryForm] = useState<ViolationCategory | "new" | null>(null)
  const [offenseForm, setOffenseForm] = useState<PolicyOffense | "new" | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const policies = useQuery({
    queryKey: ["employee-relations-policies", companyId],
    enabled: Boolean(companyId) && tab === "policies",
    queryFn: ({ signal }) => codeOfConductApi.policies(companyId!, signal),
  })
  const categories = useQuery({
    queryKey: ["employee-relations-violation-categories", companyId],
    enabled: Boolean(companyId) && (tab === "categories" || tab === "offenses"),
    queryFn: ({ signal }) => codeOfConductApi.categories(companyId!, signal),
  })
  const offenses = useQuery({
    queryKey: ["employee-relations-offenses", companyId],
    enabled: Boolean(companyId) && tab === "offenses",
    queryFn: ({ signal }) => codeOfConductApi.offenses(companyId!, signal),
  })

  if (!companyId) {
    return <div className="space-y-6"><PageHeader title="Code of Conduct" />
      <Alert>Select a company in the company selector to view or manage Code of Conduct policies.</Alert></div>
  }

  async function publishPolicy(policy: ConductPolicy) {
    setBusy(true); setError("")
    try {
      await codeOfConductApi.policyStatus(policy.id, "Published", policy.rowVersion, companyId!)
      await client.invalidateQueries({ queryKey: ["employee-relations-policies", companyId] })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to publish policy.") }
    finally { setBusy(false) }
  }

  async function inactivePolicy(policy: ConductPolicy) {
    setBusy(true); setError("")
    try {
      await codeOfConductApi.policyStatus(policy.id, "Inactive", policy.rowVersion, companyId!)
      await client.invalidateQueries({ queryKey: ["employee-relations-policies", companyId] })
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to inactivate policy.") }
    finally { setBusy(false) }
  }

  const term = search.trim().toLowerCase()
  const policyRows = (policies.data ?? []).filter(item =>
    [item.code, item.name, item.description ?? "", item.status].some(value => value.toLowerCase().includes(term)))
  const categoryRows = (categories.data ?? []).filter(item =>
    [item.code, item.name, item.description ?? ""].some(value => value.toLowerCase().includes(term)))
  const offenseRows = (offenses.data ?? []).filter(item =>
    [item.code, item.name, item.description ?? ""].some(value => value.toLowerCase().includes(term)))

  return (
    <div className="space-y-6">
      <PageHeader title="Code of Conduct"
        description="Manage policy versions, violation categories, offenses and recommended sanctions."
        actions={canManage && (
          <Button type="button" onClick={() => {
            if (tab === "policies") setPolicyForm("new")
            if (tab === "categories") setCategoryForm("new")
            if (tab === "offenses") setOffenseForm("new")
          }}><Plus /> New {tab === "policies" ? "policy" : tab === "categories" ? "category" : "offense"}</Button>
        )} />
      <div className="flex gap-2">
        {(["policies", "categories", "offenses"] as Tab[]).map(value => (
          <Button key={value} type="button" variant={tab === value ? "default" : "outline"}
            onClick={() => { setTab(value); setSearch("") }}>
            {value === "policies" ? "Policies" : value === "categories" ? "Violation Categories" : "Offenses"}
          </Button>
        ))}
      </div>
      {error && <Alert variant="destructive">{error}</Alert>}
      {tab === "policies" && (
        <DirectorySurface title="Policies" summary={policies.data ? `${policyRows.length} policies` : undefined}
          toolbar={<SearchInput label="Search policies" value={search} onChange={setSearch} />}>
          {policies.isPending ? <LoadingState rows={3} className="p-5">Loading policies…</LoadingState>
            : policies.error ? <div className="p-5"><Alert variant="destructive">{policies.error.message}</Alert></div>
            : policyRows.length ? <DirectoryRows label="Code of Conduct policies" rows={policyRows} columns={[
              { key: "policy", label: "Policy", primary: true, cell: item => <div>
                <div className="font-medium">{item.name}</div>
                <div className="text-xs text-muted-foreground">{item.code} · v{item.currentVersion}</div>
              </div> },
              { key: "dates", label: "Effectivity", cell: item => `${item.effectiveFrom}${item.effectiveTo ? ` to ${item.effectiveTo}` : " onward"}` },
              { key: "status", label: "Status", width: "7rem", cell: item => <DirectoryState active={item.status === "Published"} activeLabel={item.status} inactiveLabel={item.status} /> },
              { key: "actions", label: "Actions", actions: true, width: "14rem", cell: item => canManage
                ? <div className="flex justify-end gap-2">
                    {item.status === "Draft" && <Button size="sm" variant="outline" disabled={busy} onClick={() => setPolicyForm(item)}>Edit</Button>}
                    {item.status === "Draft" && <Button size="sm" disabled={busy} onClick={() => void publishPolicy(item)}>Publish</Button>}
                    {item.status === "Published" && <Button size="sm" variant="outline" disabled={busy} onClick={() => void inactivePolicy(item)}>Inactivate</Button>}
                  </div>
                : null },
            ]} /> : <EmptyState icon={<BookOpen />} title="No policies" description="Create a draft Code of Conduct policy." />}
        </DirectorySurface>
      )}
      {tab === "categories" && (
        <DirectorySurface title="Violation Categories" toolbar={<SearchInput label="Search categories" value={search} onChange={setSearch} />}>
          {categoryRows.length ? <DirectoryRows label="Violation categories" rows={categoryRows} columns={[
            { key: "category", label: "Category", primary: true, cell: item => <div><div className="font-medium">{item.name}</div><div className="text-xs text-muted-foreground">{item.code}</div></div> },
            { key: "status", label: "Status", width: "7rem", cell: item => <DirectoryState active={item.isActive} /> },
            { key: "actions", label: "Actions", actions: true, width: "5rem", cell: item => canManage
              ? <Button size="sm" variant="outline" onClick={() => setCategoryForm(item)}>Edit</Button> : null },
          ]} /> : <EmptyState icon={<BookOpen />} title="No violation categories" description="Create a violation category." />}
        </DirectorySurface>
      )}
      {tab === "offenses" && (
        <DirectorySurface title="Policy Offenses" toolbar={<SearchInput label="Search offenses" value={search} onChange={setSearch} />}>
          {offenseRows.length ? <DirectoryRows label="Policy offenses" rows={offenseRows} columns={[
            { key: "offense", label: "Offense", primary: true, cell: item => <div><div className="font-medium">{item.name}</div><div className="text-xs text-muted-foreground">{item.code}</div></div> },
            { key: "dates", label: "Effectivity", cell: item => `${item.effectiveFrom}${item.effectiveTo ? ` to ${item.effectiveTo}` : " onward"}` },
            { key: "status", label: "Status", width: "7rem", cell: item => <DirectoryState active={item.isActive} /> },
          ]} /> : <EmptyState icon={<BookOpen />} title="No policy offenses" description="Create an offense linked to a violation category." />}
        </DirectorySurface>
      )}
      {policyForm && <PolicyForm companyId={companyId} item={policyForm === "new" ? undefined : policyForm} onClose={() => setPolicyForm(null)} onSaved={async () => {
        await client.invalidateQueries({ queryKey: ["employee-relations-policies", companyId] }); setPolicyForm(null)
      }} />}
      {categoryForm && <CategoryForm companyId={companyId} item={categoryForm === "new" ? undefined : categoryForm} onClose={() => setCategoryForm(null)} onSaved={async () => {
        await client.invalidateQueries({ queryKey: ["employee-relations-violation-categories", companyId] }); setCategoryForm(null)
      }} />}
      {offenseForm && <OffenseForm companyId={companyId} categories={categories.data ?? []} policies={policies.data ?? []} onClose={() => setOffenseForm(null)} onSaved={async () => {
        await client.invalidateQueries({ queryKey: ["employee-relations-offenses", companyId] }); setOffenseForm(null)
      }} />}
    </div>
  )
}

function PolicyForm({ companyId, item, onClose, onSaved }: { companyId: string; item?: ConductPolicy; onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = useState(item?.code ?? "")
  const [name, setName] = useState(item?.name ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const [effectiveFrom, setEffectiveFrom] = useState(item?.effectiveFrom ?? "")
  const [effectiveTo, setEffectiveTo] = useState(item?.effectiveTo ?? "")
  const [title, setTitle] = useState(item?.versions?.[0]?.title ?? "")
  const [policyText, setPolicyText] = useState(item?.versions?.[0]?.policyText ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!code.trim() || !name.trim() || !effectiveFrom || !title.trim()) return setError("Complete required policy fields.")
    setBusy(true); setError("")
    try {
      await codeOfConductApi.savePolicy({
        code: code.trim(), name: name.trim(), description: description.trim() || null,
        effectiveFrom, effectiveTo: effectiveTo || null, title: title.trim(), policyText,
        rowVersion: item?.rowVersion,
      }, companyId, item?.id)
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save policy.") }
    finally { setBusy(false) }
  }
  return <Dialog title={item ? "Edit policy draft" : "New policy draft"} size="lg" onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Code" htmlFor="policy-code" required><Input id="policy-code" required value={code} onChange={e => setCode(e.target.value)} /></FormField>
        <FormField label="Policy name" htmlFor="policy-name" required><Input id="policy-name" required value={name} onChange={e => setName(e.target.value)} /></FormField>
        <FormField label="Effective from" htmlFor="policy-from" required><Input id="policy-from" type="date" required value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} /></FormField>
        <FormField label="Effective to" htmlFor="policy-to"><Input id="policy-to" type="date" value={effectiveTo} onChange={e => setEffectiveTo(e.target.value)} /></FormField>
      </div>
      <FormField label="Description" htmlFor="policy-description"><Input id="policy-description" value={description} onChange={e => setDescription(e.target.value)} /></FormField>
      <FormField label="Version title" htmlFor="policy-title" required><Input id="policy-title" required value={title} onChange={e => setTitle(e.target.value)} /></FormField>
      <FormField label="Policy text" htmlFor="policy-text"><Textarea id="policy-text" className="min-h-32" value={policyText} onChange={e => setPolicyText(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save draft"}</Button></DialogActions>
    </form>
  </Dialog>
}

function CategoryForm({ companyId, item, onClose, onSaved }: { companyId: string; item?: ViolationCategory; onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = useState(item?.code ?? "")
  const [name, setName] = useState(item?.name ?? "")
  const [description, setDescription] = useState(item?.description ?? "")
  const isActive = item?.isActive ?? true
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true); setError("")
    try {
      await codeOfConductApi.saveCategory({ code: code.trim(), name: name.trim(), description: description.trim() || null, severityLevelId: item?.severityLevelId ?? null, isActive, rowVersion: item?.rowVersion }, companyId, item?.id)
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save category.") }
    finally { setBusy(false) }
  }
  return <Dialog title={item ? "Edit violation category" : "New violation category"} onClose={onClose}>
    <form className="space-y-4" onSubmit={save}>
      <FormField label="Code" htmlFor="category-code" required><Input id="category-code" required value={code} onChange={e => setCode(e.target.value)} /></FormField>
      <FormField label="Name" htmlFor="category-name" required><Input id="category-name" required value={name} onChange={e => setName(e.target.value)} /></FormField>
      <FormField label="Description" htmlFor="category-description"><Input id="category-description" value={description} onChange={e => setDescription(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save</Button></DialogActions>
    </form>
  </Dialog>
}

function OffenseForm({ companyId, categories, policies, onClose, onSaved }: {
  companyId: string
  categories: ViolationCategory[]
  policies: ConductPolicy[]
  onClose: () => void
  onSaved: () => void
}) {
  const [categoryId, setCategoryId] = useState("")
  const [policyId, setPolicyId] = useState("")
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [effectiveFrom, setEffectiveFrom] = useState("")
  const [effectiveTo, setEffectiveTo] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!categoryId || !code.trim() || !name.trim() || !effectiveFrom) return setError("Complete required offense fields.")
    setBusy(true); setError("")
    try {
      await codeOfConductApi.saveOffense({
        code: code.trim(), name: name.trim(), description: description.trim() || null,
        violationCategoryId: categoryId, policyId: policyId || null, policyVersionId: null,
        severityLevelId: null, recommendedSanctionTypeId: null,
        effectiveFrom, effectiveTo: effectiveTo || null, isActive: true,
      }, companyId)
      onSaved()
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save offense.") }
    finally { setBusy(false) }
  }
  return <Dialog title="New policy offense" onClose={onClose}>
    <form className="space-y-4" onSubmit={save}>
      <FormField label="Violation category" htmlFor="offense-category" required>
        <SearchableSelect id="offense-category" required value={categoryId} onValueChange={nextValue => setCategoryId(nextValue)}
          placeholder="Select category"
          options={categories.map(item => ({ value: item.id, label: item.name }))} />
      </FormField>
      <FormField label="Policy (optional)" htmlFor="offense-policy">
        <SearchableSelect id="offense-policy" value={policyId} onValueChange={nextValue => setPolicyId(nextValue)}
          placeholder="No policy link"
          options={policies.map(item => ({ value: item.id, label: item.name }))} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Code" htmlFor="offense-code" required><Input id="offense-code" required value={code} onChange={e => setCode(e.target.value)} /></FormField>
        <FormField label="Name" htmlFor="offense-name" required><Input id="offense-name" required value={name} onChange={e => setName(e.target.value)} /></FormField>
        <FormField label="Effective from" htmlFor="offense-from" required><Input id="offense-from" type="date" required value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} /></FormField>
        <FormField label="Effective to" htmlFor="offense-to"><Input id="offense-to" type="date" value={effectiveTo} onChange={e => setEffectiveTo(e.target.value)} /></FormField>
      </div>
      <FormField label="Description" htmlFor="offense-description"><Input id="offense-description" value={description} onChange={e => setDescription(e.target.value)} /></FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>Save</Button></DialogActions>
    </form>
  </Dialog>
}
