import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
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
export default function CompaniesPage() {
  const client = useQueryClient()
  const canManage = usePermission("companies.manage")
  const canCreate = usePermission("identity.group.write")
  const canMembers = usePermission("identity.users.read")
  const companies = useQuery({ queryKey: ["companies", "management"], queryFn: () => apiRequest<Company[]>("/api/companies") })
  const [editing, setEditing] = useState<Company | null>(null)
  const [deleting, setDeleting] = useState<Company | null>(null)
  const save = useMutation({ mutationFn: (company: Company) => apiRequest("/api/companies" + (company.id ? "/" + company.id : ""), {
    method: company.id ? "PUT" : "POST", body: company,
  }), onSuccess: async () => { setEditing(null); await client.invalidateQueries({ queryKey: ["companies"] }) } })
  const remove = useMutation({ mutationFn: (company: Company) => apiRequest("/api/companies/" + company.id, { method: "DELETE" }),
    onSuccess: async () => { setDeleting(null); await client.invalidateQueries({ queryKey: ["companies"] }) } })
  const uploadLogo = useMutation({ mutationFn: async ({ companyId, file }: { companyId: string; file: File }) => {
    const form = new FormData(); form.append("File", file)
    return apiUpload<void>(`/api/companies/${companyId}/logo`, form, { companyId, method: "PUT" })
  }, onSuccess: async (_result, variables) => {
    setEditing(current => current ? { ...current, logoUrl: `/api/companies/${variables.companyId}/logo` } : current)
    await client.invalidateQueries({ queryKey: ["companies"] }); await client.invalidateQueries({ queryKey: ["company-logo"] })
  } })
  const removeLogo = useMutation({ mutationFn: (companyId: string) => apiRequest<void>(`/api/companies/${companyId}/logo`, { method: "DELETE", companyId }),
    onSuccess: async (_result, companyId) => {
      setEditing(current => current?.id === companyId ? { ...current, logoUrl: null } : current)
      await client.invalidateQueries({ queryKey: ["companies"] }); await client.invalidateQueries({ queryKey: ["company-logo"] })
    } })
  return <div className="space-y-6">
    <PageHeader title="Companies" description="Company configuration and authorized access." actions={canManage && canCreate && <Button onClick={() => { save.reset(); setEditing({ ...blank }) }}>Add company</Button>} />
    {companies.isPending && <p role="status">Loading companies…</p>}
    {companies.isError && <Alert variant="destructive">{companies.error.message}<Button onClick={() => void companies.refetch()}>Retry</Button></Alert>}
    <div className="overflow-x-auto rounded-lg border border-border bg-card"><table className="w-full text-left text-sm">
      <thead className="bg-muted"><tr>{["Code", "Company", "Country / currency", "Status", "Actions"].map(label => <th key={label} className="p-3">{label}</th>)}</tr></thead>
      <tbody>{companies.data?.map(company => <tr key={company.id} className="border-t border-border">
        <td className="p-3">{company.code}</td><td className="p-3"><div className="flex items-center gap-3"><CompanyLogo logoUrl={company.logoUrl} name={company.displayName} className="size-9 shrink-0 rounded-md" /><div><strong>{company.displayName}</strong><p className="text-muted-foreground">{company.legalName}</p></div></div></td>
        <td className="p-3">{company.country} / {company.currency}</td><td className="p-3">{company.isActive ? "Active" : "Inactive"}</td>
        <td className="flex gap-2 p-3">{canManage && <><Button variant="outline" onClick={() => { save.reset(); setEditing({ ...company }) }}>Edit</Button><Button variant="outline" onClick={() => { remove.reset(); setDeleting(company) }}>Delete</Button></>}</td>
      </tr>)}</tbody>
    </table></div>
    {editing && <Dialog title={editing.id ? "Edit company" : "Add company"} onClose={() => { if (!save.isPending) setEditing(null) }}>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); save.mutate(editing) }}>
        {fields.map(([key, label]) => <label key={key} className="block space-y-1 text-sm">{label}<Input required={key !== "address"} value={editing[key] ?? ""} onChange={event => setEditing({ ...editing, [key]: event.target.value })} /></label>)}
        {editing.id && <section className="space-y-2 rounded-lg border border-border p-3" aria-label="Company logo management">
          <h3 className="text-sm font-semibold">Company logo</h3>
          <div className="flex items-center gap-3"><CompanyLogo logoUrl={editing.logoUrl} name={editing.displayName || "Company"} className="size-14 rounded-md" />
            <label className="min-w-0 flex-1 space-y-1 text-sm">Upload PNG or JPEG (up to 2 MB)<Input type="file" accept="image/png,image/jpeg" disabled={uploadLogo.isPending} onChange={event => {
              const file = event.target.files?.[0]; if (file) uploadLogo.mutate({ companyId: editing.id, file }); event.target.value = ""
            }} /></label>
            {editing.logoUrl && <Button type="button" variant="outline" disabled={removeLogo.isPending} onClick={() => removeLogo.mutate(editing.id)}>Remove logo</Button>}
          </div>
          {uploadLogo.isError && <Alert variant="destructive">{uploadLogo.error.message}</Alert>}
          {removeLogo.isError && <Alert variant="destructive">{removeLogo.error.message}</Alert>}
          {uploadLogo.isPending && <p role="status" className="text-xs text-muted-foreground">Uploading logo…</p>}
        </section>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.isActive} onChange={event => setEditing({ ...editing, isActive: event.target.checked })} />Active — deactivation denies company access</label>
        {save.isError && <Alert variant="destructive">{save.error.message}</Alert>}
        <Button disabled={save.isPending} type="submit">{save.isPending ? "Saving…" : "Save company"}</Button>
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
