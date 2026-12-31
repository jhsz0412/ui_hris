import { FormField } from "@/components/ui/form-field"
import { Checkbox } from "@/components/ui/checkbox"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiRequest } from "@/services/api-client"
import { usePermission } from "@/features/auth/hooks/use-account"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Alert } from "@/components/ui/alert"
import { useCompanies } from "./company-api"
import { useCompanyId } from "@/services/company-context"

type Membership = { principalId: string; isService: boolean; isActive: boolean; employeeId: string | null }
export default function CompanyMemberships() {
  const client = useQueryClient()
  const companyId = useCompanyId()
  const companies = useCompanies()
  const company = companies.data?.find(c => c.id === companyId)
  const canManage = usePermission("identity.group.write")
  const members = useQuery({ queryKey: ["company-memberships"], queryFn: () => apiRequest<Membership[]>("/api/company-memberships"), retry: false })
  const [form, setForm] = useState({ principalId: "", employeeId: "", isService: false, isActive: true })
  const save = useMutation({ mutationFn: () => apiRequest(`/api/company-memberships/${form.principalId}?isService=${form.isService}`, {
    method: "PUT", body: { isActive: form.isActive, employeeId: form.employeeId || null },
  }), onSuccess: () => client.invalidateQueries({ queryKey: ["company-memberships"] }) })
  return <section className="space-y-3 rounded-lg border border-border bg-card p-4">
    <h2 className="text-lg font-semibold">Memberships — {company?.displayName}</h2>
    <p className="text-sm text-muted-foreground">Membership enables company selection. Assign company roles in Users to authorize operations.</p>
    {members.isError && <Alert variant="destructive">{members.error.message}</Alert>}
    {members.data?.map(member => <div key={member.principalId + member.isService} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-sm">
      <span>{member.isService ? "Service account" : "User"} {member.principalId} · {member.isActive ? "Active" : "Inactive"}</span>
      {canManage && <Button variant="outline" onClick={() => setForm({ ...member, employeeId: member.employeeId ?? "" })}>Edit membership</Button>}
    </div>)}
    {canManage && <form className="space-y-3" onSubmit={event => { event.preventDefault(); save.mutate() }}>
      <FormField label="User or service account ID">
        <Input required value={form.principalId} onChange={event => setForm({ ...form, principalId: event.target.value })} />
      </FormField>
      <FormField label="Company employment ID (optional)">
        <Input disabled={form.isService} value={form.employeeId} onChange={event => setForm({ ...form, employeeId: event.target.value })} />
      </FormField>
      <label className="flex gap-2 text-sm"><Checkbox checked={form.isService} onChange={event => setForm({ ...form, isService: event.target.checked, employeeId: "" })} />Service account</label>
      <label className="flex gap-2 text-sm"><Checkbox checked={form.isActive} onChange={event => setForm({ ...form, isActive: event.target.checked })} />Active membership</label>
      {save.isError && <Alert variant="destructive">{save.error.message}</Alert>}
      {save.isSuccess && <p role="status">Membership saved.</p>}
      <Button type="submit" disabled={save.isPending}>Save membership</Button>
    </form>}
  </section>
}
