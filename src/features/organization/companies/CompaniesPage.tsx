import { FormField } from "@/components/ui/form-field"
import { toast } from "@/components/ui/toast-manager"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { apiRequest, apiUpload } from "@/services/api-client"
import { usePermission } from "@/features/auth/hooks/use-account"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Alert } from "@/components/ui/alert"
import Dialog from "@/components/ui/dialog"
import { PageHeader } from "@/components/ui/page-header"
import CompanyLogo from "./CompanyLogo"
import type { Company } from "./company-api"
import CompanyMemberships from "./CompanyMemberships"

const blank: Company = { id: "", code: "", legalName: "", displayName: "", address: "", country: "PH", currency: "PHP", timeZone: "Asia/Manila", isActive: true, rowVersion: "", logoUrl: null }
const fields = [ ["code", "Code"], ["legalName", "Legal name"], ["displayName", "Display name"], ["address", "Address"], ["country", "Country (two-letter code)"], ["currency", "Currency (three-letter code)"], ["timeZone", "Time zone"]] as const
const managementCompaniesKey = ["companies", "management"] as const

async function changeCompanyLogo({ companyId, file }: { companyId: string; file?: File }) {
  const path = `/api/companies/${companyId}/logo`
  const signal = AbortSignal.timeout(30_000)
  try {
    if (!file) return await apiRequest<void>(path, { method: "DELETE", companyId, signal })
    const form = new FormData()
    form.append("File", file)
    return await apiUpload<void>(path, form, { method: "PUT", companyId, signal })
  } catch (error) {
    if (signal.aborted) throw new Error("The logo request timed out. Check the current logo before trying again.", { cause: error })
    throw error
  }
}

export default function CompaniesPage() {
  const client = useQueryClient()
  const canManage = usePermission("companies.manage")
  const canCreate = usePermission("identity.group.write")
  const canMembers = usePermission("identity.users.read")
  const companies = useQuery({ queryKey: managementCompaniesKey, queryFn: ({ signal }) => apiRequest<Company[]>("/api/companies", { signal }) })
  const [editing, setEditing] = useState<Company | null>(null)
  const [deleting, setDeleting] = useState<Company | null>(null)
  const [viewing, setViewing] = useState<Company | null>(null)
  const [search, setSearch] = useState("")
  const [state, setState] = useState("all")
  const rows = (companies.data ?? []).filter(company =>
    (state === "all" || company.isActive === (state === "active")) &&
    [company.code, company.displayName, company.legalName].some(value => value.toLowerCase().includes(search.trim().toLowerCase())))
  const save = useMutation({ mutationFn: (company: Company) => apiRequest("/api/companies" + (company.id ? "/" + company.id : ""), {
    method: company.id ? "PUT" : "POST", body: company,
  }), onSuccess: async () => { setEditing(null); toast.success("Company saved."); await client.invalidateQueries({ queryKey: ["companies"] }) } })
  const remove = useMutation({ mutationFn: (company: Company) => apiRequest("/api/companies/" + company.id, { method: "DELETE" }),
    onSuccess: async () => { setDeleting(null); toast.success("Company deleted."); await client.invalidateQueries({ queryKey: ["companies"] }) } })
  const logoChange = useMutation({ mutationFn: changeCompanyLogo, onSuccess: (_result, { companyId, file }) => {
    const path = `/api/companies/${companyId}/logo`
    const logoUrl = file ? path : null
    const logoKey = ["company-logo", path]
    const companiesFilter = { queryKey: ["companies"] }
    void client.cancelQueries({ queryKey: logoKey, exact: true })
    void client.cancelQueries(companiesFilter)
    const previous = client.getQueryData<Company[]>(managementCompaniesKey)?.find(company => company.id === companyId)
    client.setQueryData<Blob | null>(logoKey, file ?? null)
    client.setQueriesData<Company[]>(companiesFilter, rows => rows?.map(company => company.id === companyId ? { ...company, logoUrl } : company))
    setEditing(current => current?.id === companyId ? { ...current, logoUrl } : current)

    void client.invalidateQueries(companiesFilter).then(() => {
      const updated = client.getQueryData<Company[]>(managementCompaniesKey)?.find(company => company.id === companyId)
      // Logo changes advance the row version. Preserve conflict detection if the company details also changed.
      if (previous && updated && updated.isActive === previous.isActive && fields.every(([key]) => updated[key] === previous[key])) {
        setEditing(current => current?.id === companyId && current.rowVersion === previous.rowVersion
          ? { ...current, rowVersion: updated.rowVersion } : current)
      }
    })
  } })
  const logoControlsDisabled = logoChange.isPending || save.isPending
  const saveDisabled = logoControlsDisabled || (logoChange.isSuccess && companies.isFetching)
  return <div className="space-y-6">
    <PageHeader title="Companies" description="Manage your companies and their authorized access." actions={canManage && canCreate && <Button onClick={() => { save.reset(); logoChange.reset(); setEditing({ ...blank }) }}><Plus size={16} aria-hidden="true"/> Add company</Button>} />
    {companies.isPending && <LoadingState className="p-0">Loading companies…</LoadingState>}
    {companies.isError && <Alert variant="destructive">{companies.error.message}<Button onClick={() => void companies.refetch()}>Retry</Button></Alert>}
    {companies.data && <DirectorySurface title="Company directory"
      summary={`${rows.length} of ${companies.data.length} companies`}
      toolbar={<>
        <SearchInput className="w-full sm:w-64" label="Search companies" placeholder="Search company name or code" value={search} onChange={setSearch}/>
        <Select className="w-full sm:w-36" aria-label="Filter companies by status" value={state} onChange={event => setState(event.target.value)}>
          <option value="all">All statuses</option><option value="active">Active only</option><option value="inactive">Inactive only</option>
        </Select>
      </>}>
      {rows.length ? <DirectoryRows rows={rows} label="Companies" columns={[
        { key: "company", label: "Company", primary: true, cell: company => <div className="flex min-w-0 items-center gap-3">
          <CompanyLogo logoUrl={company.logoUrl} name={company.displayName} className="size-9 shrink-0 rounded-md"/>
          <div className="min-w-0"><button type="button" onClick={() => setViewing(company)} className="rounded-sm text-left font-semibold hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{company.displayName}</button>
            <p className="mt-0.5 text-xs text-muted-foreground">{company.legalName}</p>
          </div>
        </div> },
        { key: "code", label: "Code", width: "7rem", cell: company => <span className="font-mono text-xs text-muted-foreground">{company.code}</span> },
        { key: "region", label: "Country / currency", width: "10rem", cell: company => `${company.country} / ${company.currency}` },
        { key: "state", label: "State", width: "6rem", cell: company => <DirectoryState active={company.isActive}/> },
        { key: "actions", label: "Actions", width: "5rem", actions: true, cell: company => <DirectoryActions label={company.displayName} onView={() => setViewing(company)} actions={canManage ? [
          { label: "Edit company", icon: <Pencil/>, onClick: () => { save.reset(); logoChange.reset(); setEditing({ ...company }) } },
          { label: "Delete company", icon: <Trash2/>, destructive: true, onClick: () => { remove.reset(); setDeleting(company) } },
        ] : []}/> },
      ]}/> : <div className="p-5"><EmptyState title={companies.data.length ? "No matching results." : "No companies yet."}
        description={companies.data.length ? "Try adjusting your search or filters." : "Add a company to get started."}
        action={(search || state !== "all") && <Button variant="outline" onClick={() => { setSearch(""); setState("all") }}>Clear filters</Button>}/></div>}
    </DirectorySurface>}
    {viewing && <Dialog title={viewing.displayName} description={`Company code ${viewing.code}`} onClose={() => setViewing(null)}>
      <dl className="grid gap-4 sm:grid-cols-2">
        {fields.filter(([key]) => key !== "code" && key !== "displayName").map(([key, label]) => <div key={key} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm">{viewing[key] || "Not provided"}</dd>
        </div>)}
        <div><dt className="mb-1 text-xs text-muted-foreground">State</dt><dd><DirectoryState active={viewing.isActive}/></dd></div>
      </dl>
    </Dialog>}
    {editing && <Dialog title={editing.id ? "Edit company" : "Add company"} onClose={() => { if (!logoControlsDisabled) setEditing(null) }}>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (!saveDisabled) save.mutate(editing) }}>
        {fields.map(([key, label]) => <FormField key={key} label={label}>
          <Input required={key !== "address"} value={editing[key] ?? ""} onChange={event => setEditing({ ...editing, [key]: event.target.value })} />
        </FormField>)}
        {editing.id && <section className="space-y-2 rounded-lg border border-border p-3" aria-label="Company logo management">
          <h3 className="text-sm font-semibold">Company logo</h3>
          <div className="flex items-center gap-3"><CompanyLogo logoUrl={editing.logoUrl} name={editing.displayName || "Company"} className="size-14 rounded-md" />
            <FormField className="min-w-0 flex-1" label="Upload PNG or JPEG (up to 2 MB)">
              <Input type="file" accept="image/png,image/jpeg" disabled={logoControlsDisabled} onChange={event => {
              const file = event.target.files?.[0]; if (file) logoChange.mutate({ companyId: editing.id, file }); event.target.value = ""
            }} />
            </FormField>
            {editing.logoUrl && <Button type="button" variant="outline" disabled={logoControlsDisabled} onClick={() => logoChange.mutate({ companyId: editing.id })}>Remove logo</Button>}
          </div>
          {logoChange.isError && <Alert variant="destructive">{logoChange.error.message}</Alert>}
          {logoChange.isPending && <p role="status" className="text-xs">{logoChange.variables.file ? "Uploading logo…" : "Removing logo…"}</p>}
          {logoChange.isSuccess && <p role="status" className="text-xs">{logoChange.variables.file ? "Logo uploaded successfully." : "Logo removed successfully."}</p>}
        </section>}
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={editing.isActive} onChange={event => setEditing({ ...editing, isActive: event.target.checked })} />Active — deactivation denies company access</label>
        {save.isError && <Alert variant="destructive">{save.error.message}</Alert>}
        <Button disabled={saveDisabled} type="submit">{save.isPending ? "Saving…" : "Save company"}</Button>
      </form>
    </Dialog>}
    {deleting && <Dialog title="Delete company" onClose={() => { if (!remove.isPending) setDeleting(null) }}>
      <p className="mb-4">Delete {deleting.displayName}? Referenced companies cannot be deleted. Deactivate them to retain history.</p>
      {remove.isError && <Alert variant="destructive">{remove.error.message}</Alert>}
      <Button disabled={remove.isPending} onClick={() => remove.mutate(deleting)}>Delete company</Button>
    </Dialog>}
    {canMembers && <CompanyMemberships />}
  </div>
}
