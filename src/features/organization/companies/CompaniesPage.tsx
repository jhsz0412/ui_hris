import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiRequest } from "@/services/api-client"
import { usePermission } from "@/features/auth/hooks/use-account"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Alert } from "@/components/ui/alert"
import Dialog from "@/components/ui/dialog"
import { PageHeader } from "@/components/ui/page-header"
import type { Company } from "./company-api"
import CompanyMemberships from "./CompanyMemberships"

const blank: Company = { id: "", code: "", legalName: "", displayName: "", address: "", country: "PH", currency: "PHP", timeZone: "Asia/Manila", isActive: true, rowVersion: "" }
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
  return <div className="space-y-6">
    <PageHeader title="Companies" description="Company configuration and authorized access." actions={canManage && canCreate && <Button onClick={() => { save.reset(); setEditing({ ...blank }) }}>Add company</Button>} />
    {companies.isPending && <p role="status">Loading companies…</p>}
    {companies.isError && <Alert variant="destructive">{companies.error.message}<Button onClick={() => void companies.refetch()}>Retry</Button></Alert>}
    <div className="overflow-x-auto rounded-lg border border-border bg-card"><table className="w-full text-left text-sm">
      <thead className="bg-muted"><tr>{["Code", "Company", "Country / currency", "Status", "Actions"].map(label => <th key={label} className="p-3">{label}</th>)}</tr></thead>
      <tbody>{companies.data?.map(company => <tr key={company.id} className="border-t border-border">
        <td className="p-3">{company.code}</td><td className="p-3"><strong>{company.displayName}</strong><p className="text-muted-foreground">{company.legalName}</p></td>
        <td className="p-3">{company.country} / {company.currency}</td><td className="p-3">{company.isActive ? "Active" : "Inactive"}</td>
        <td className="flex gap-2 p-3">{canManage && <><Button variant="outline" onClick={() => { save.reset(); setEditing({ ...company }) }}>Edit</Button><Button variant="outline" onClick={() => { remove.reset(); setDeleting(company) }}>Delete</Button></>}</td>
      </tr>)}</tbody>
    </table></div>
    {editing && <Dialog title={editing.id ? "Edit company" : "Add company"} onClose={() => { if (!save.isPending) setEditing(null) }}>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); save.mutate(editing) }}>
        {fields.map(([key, label]) => <label key={key} className="block space-y-1 text-sm">{label}<Input required={key !== "address"} value={editing[key] ?? ""} onChange={event => setEditing({ ...editing, [key]: event.target.value })} /></label>)}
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
