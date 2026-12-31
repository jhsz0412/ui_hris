import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface, DirectoryState } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { PROVIDER_KINDS, benefitsApi as api, type BenefitProvider } from "./benefits-api"

export default function ProvidersPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const manage = usePermission("benefits.providers.manage")

  return <div className="space-y-6">
    <PageHeader title="Benefit Providers" description="Manage HMO, insurance, government and third-party benefit providers." />
    {company ? <Workspace key={company + ":" + generation} company={company} manage={manage && company === writable} />
      : <Alert>Select one company to view its benefit providers.</Alert>}
  </div>
}

function Workspace({ company, manage }: { company: string; manage: boolean }) {
  const [record, setRecord] = useState<BenefitProvider | null | undefined>(undefined)
  const client = useQueryClient()
  const key = ["benefits", company, "providers"]
  const providers = useQuery({ queryKey: key, queryFn: ({ signal }) => api.providers(company, signal) })

  return <>
    {providers.error && <Alert variant="destructive">{providers.error.message}</Alert>}
    <DirectorySurface title="Providers" toolbar={manage && <Button onClick={() => setRecord(null)}>New provider</Button>}>
      {providers.isPending ? <LoadingState rows={3}>Loading benefit providers…</LoadingState>
        : providers.data?.length ? <DirectoryRows label="Benefit providers" rows={providers.data} columns={[
          { key: "name", label: "Provider", sortValue: row => row.name, primary: true, cell: row => <>{row.name}<div className="text-muted-foreground">{row.code}</div></> },
          { key: "kind", label: "Kind", cell: row => PROVIDER_KINDS[row.kind] },
          { key: "contact", label: "Contact person", cell: row => row.contactPerson ?? "—" },
          { key: "email", label: "Email", cell: row => row.email ?? "—" },
          { key: "phone", label: "Phone", cell: row => row.phone ?? "—" },
          { key: "active", label: "Active", cell: row => <DirectoryState active={row.isActive} /> },
          { key: "actions", label: "Actions", actions: true, cell: row => <Button variant="outline"
            onClick={() => setRecord(row)}>{manage ? "Edit" : "View"}</Button> },
        ]} /> : !providers.error && <div className="p-4"><EmptyState title="No benefit providers." /></div>}
    </DirectorySurface>
    {record !== undefined && <Dialog title={record?.name ?? "New benefit provider"} size="lg" onClose={() => setRecord(undefined)}>
      {record || manage ? <ProviderEditor provider={record ?? undefined} manage={manage} save={async input => {
        await api.saveProvider(company, input, record ?? undefined)
        setRecord(undefined)
        await client.invalidateQueries({ queryKey: key })
      }} /> : <p>Provider details unavailable.</p>}
    </Dialog>}
  </>
}

function ProviderEditor({ provider, manage, save }: {
  provider?: BenefitProvider
  manage: boolean
  save: (input: Omit<BenefitProvider, "id" | "rowVersion">) => Promise<void>
}) {
  const [code, setCode] = useState(provider?.code ?? "")
  const [name, setName] = useState(provider?.name ?? "")
  const [kind, setKind] = useState(provider?.kind ?? 1)
  const [contactPerson, setContactPerson] = useState(provider?.contactPerson ?? "")
  const [email, setEmail] = useState(provider?.email ?? "")
  const [phone, setPhone] = useState(provider?.phone ?? "")
  const [address, setAddress] = useState(provider?.address ?? "")
  const [notes, setNotes] = useState(provider?.notes ?? "")
  const [isActive, setIsActive] = useState(provider?.isActive ?? true)
  const mutation = useMutation({
    mutationFn: () => save({
      code, name, kind, contactPerson: contactPerson || null, email: email || null, phone: phone || null,
      address: address || null, notes: notes || null, isActive,
    }),
  })

  if (!manage) return <div className="space-y-2 text-sm">
    {provider?.contactPerson && <p>Contact person: {provider.contactPerson}</p>}
    {provider?.email && <p>Email: {provider.email}</p>}
    {provider?.phone && <p>Phone: {provider.phone}</p>}
    {provider?.address && <p>Address: {provider.address}</p>}
    {provider?.notes && <p>Notes: {provider.notes}</p>}
  </div>

  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-4" disabled={mutation.isPending}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Provider name">
          <Input required maxLength={150} value={name}
          onChange={e => setName(e.target.value)} />
        </FormField>
        <FormField label="Provider code">
          <Input required disabled={!!provider} maxLength={40} pattern="[A-Za-z0-9\-]+"
          value={code} onChange={e => setCode(e.target.value)} />
        </FormField>
        <FormField label="Provider kind">
          <Select value={kind} onChange={e => setKind(Number(e.target.value))}>
            {Object.entries(PROVIDER_KINDS).map(([value, label]) =>
              <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
        <FormField label="Contact person">
          <Input maxLength={150} value={contactPerson}
          onChange={e => setContactPerson(e.target.value)} />
        </FormField>
        <FormField label="Email">
          <Input type="email" maxLength={254} value={email}
          onChange={e => setEmail(e.target.value)} />
        </FormField>
        <FormField label="Phone">
          <Input maxLength={30} value={phone}
          onChange={e => setPhone(e.target.value)} />
        </FormField>
        <FormField className="sm:col-span-2" label="Address">
          <Input maxLength={500} value={address}
          onChange={e => setAddress(e.target.value)} />
        </FormField>
        <FormField className="sm:col-span-2" label="Notes">
          <Input maxLength={2000} value={notes}
          onChange={e => setNotes(e.target.value)} />
        </FormField>
      </div>
      <label className="flex items-center gap-2"><Checkbox checked={isActive}
        onChange={e => setIsActive(e.target.checked)} />Active</label>
      <Button type="submit" disabled={mutation.isPending}>Save provider</Button>
    </fieldset>
  </form>
}
