import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { usePermission } from "@/features/auth/hooks/use-account"
import { identityPageSize } from "@/features/identity/directory"
import { getPermissions } from "@/features/identity/permissions/api/permission-api"
import {
  createServiceAccount,
  getServiceAccountDetails,
  getServiceAccounts,
  revokeServiceCredential,
  rotateServiceCredential,
  setServiceAccountPermissions,
  setServiceAccountStatus,
} from "@/features/identity/service-accounts/api/service-account-api"
import {
  createServiceAccountSchema,
  type CreateServiceAccountInput,
  type IssuedServiceCredential,
  type ServicePermissionGrant,
  type ServiceScopeType,
} from "@/features/identity/service-accounts/schemas/service-account-schema"
import { getUsers } from "@/features/identity/users/api/user-api"
import { getDepartments } from "@/features/organization/departments/api/department-api"

function SecretBanner({ issued, onDismiss }: { issued: IssuedServiceCredential; onDismiss: () => void }) {
  return <section role="status" className="space-y-2 rounded-xl border border-teal-300 bg-teal-50 p-4 text-sm">
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-semibold text-teal-950">Copy service secret now</h2>
      <Button variant="outline" size="xs" onClick={onDismiss}>Dismiss</Button>
    </div>
    <p>This client secret is shown only once. Store it in deployment secret storage.</p>
    <p><span className="font-medium">Client ID:</span> <code className="font-mono">{issued.clientId}</code></p>
    <p><span className="font-medium">Client Secret:</span> <code className="break-all font-mono">{issued.clientSecret}</code></p>
  </section>
}

function CreateServiceAccountForm({ onCreated }: { onCreated: (issued: IssuedServiceCredential) => void }) {
  const canReadUsers = usePermission("identity.users.read")
  const users = useQuery({
    queryKey: ["identity", "users-owners"],
    queryFn: ({ signal }) => getUsers(1, signal),
    enabled: canReadUsers,
    retry: false,
  })
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(createServiceAccountSchema),
    defaultValues: { name: "", description: "", ownerUserId: "" },
  })
  const create = useMutation({
    mutationFn: (values: CreateServiceAccountInput) => createServiceAccount(values),
    onSuccess: issued => { reset(); onCreated(issued) },
  })
  const error = errors.name?.message || errors.ownerUserId?.message || create.error?.message

  return <form className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5"
    onSubmit={handleSubmit(values => create.mutate(values))}>
    <h2 className="text-lg font-semibold">Create service account</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor="svc-name" className="text-sm font-medium">Name</label>
        <Input id="svc-name" {...register("name")}/>
      </div>
      <div>
        <label htmlFor="svc-owner" className="text-sm font-medium">Owner user</label>
        {canReadUsers && users.data ? (
          <select id="svc-owner" className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm" {...register("ownerUserId")}>
            <option value="">Select owner</option>
            {users.data.items.filter(u => u.isActive).map(u => (
              <option key={u.id} value={u.id}>{u.username}</option>
            ))}
          </select>
        ) : (
          <Input id="svc-owner" placeholder="Owner user GUID" {...register("ownerUserId")}/>
        )}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="svc-desc" className="text-sm font-medium">Description</label>
        <Input id="svc-desc" {...register("description")}/>
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create service account"}</Button>
  </form>
}

function ServiceAccountDetailPanel({ accountId, onRotated, onChanged, onClose }: {
  accountId: string
  onRotated: (issued: IssuedServiceCredential) => void
  onChanged: () => void
  onClose: () => void
}) {
  const canManageGrants = usePermission("identity.grants.manage")
  const canReadPermissions = usePermission("identity.permissions.read")
  const canReadDepartments = usePermission("departments.read")

  const details = useQuery({
    queryKey: ["identity", "service-account", accountId],
    queryFn: ({ signal }) => getServiceAccountDetails(accountId, signal),
    retry: false,
  })
  const permissions = useQuery({
    queryKey: ["identity", "permissions"],
    queryFn: ({ signal }) => getPermissions(signal),
    enabled: canManageGrants && canReadPermissions,
    retry: false,
  })
  const departments = useQuery({
    queryKey: ["organization", "departments"],
    queryFn: ({ signal }) => getDepartments(signal),
    enabled: canManageGrants && canReadDepartments,
    retry: false,
  })

  const [overlapMinutes, setOverlapMinutes] = useState("60")
  const [grants, setGrants] = useState<ServicePermissionGrant[] | null>(null)
  const [notice, setNotice] = useState("")

  const currentGrants = grants ?? details.data?.grants ?? []
  const rowVersion = details.data?.account.rowVersion ?? ""

  const toggleStatus = useMutation({
    mutationFn: () => setServiceAccountStatus(accountId, { isActive: !details.data!.account.isActive, rowVersion }),
    onSuccess: () => { setNotice("Status updated."); void details.refetch(); onChanged() },
  })
  const rotate = useMutation({
    mutationFn: () => rotateServiceCredential(accountId, { rowVersion, overlapMinutes: Number(overlapMinutes) || 0 }),
    onSuccess: issued => { void details.refetch(); onChanged(); onRotated(issued) },
  })
  const revoke = useMutation({
    mutationFn: (credentialId: string) => revokeServiceCredential(accountId, credentialId, rowVersion),
    onSuccess: () => { setNotice("Credential revoked."); void details.refetch(); onChanged() },
  })
  const savePermissions = useMutation({
    mutationFn: () => setServiceAccountPermissions(accountId, currentGrants, rowVersion),
    onSuccess: () => { setNotice("Permissions saved."); setGrants(null); void details.refetch(); onChanged() },
  })

  function addGrant() {
    const readPerm = permissions.data?.find(p => p.code === "identity.users.read")?.id ?? ""
    if (!readPerm) return
    setGrants([...currentGrants, { permissionId: readPerm, scopeType: "Organization", departmentId: null }])
  }

  function updateGrant(index: number, scopeType: ServiceScopeType, departmentId?: string | null) {
    setGrants(currentGrants.map((g, idx) => idx !== index ? g : {
      ...g,
      scopeType,
      departmentId: scopeType === "Department" ? (departmentId ?? g.departmentId ?? departments.data?.[0]?.id ?? "") : null,
    }))
  }

  function removeGrant(index: number) {
    setGrants(currentGrants.filter((_, idx) => idx !== index))
  }

  const error = details.error?.message || toggleStatus.error?.message || rotate.error?.message ||
    revoke.error?.message || savePermissions.error?.message

  return <section className="space-y-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-semibold">{details.data?.account.name ?? "Service account"}</h2>
      <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
    </div>
    {notice && <p role="status" className="text-sm font-medium text-teal-700">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    {details.isPending ? <p role="status">Loading details…</p> : details.data && <>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <span>Client ID: <code className="font-mono">{details.data.account.clientId}</code></span>
        <Button variant={details.data.account.isActive ? "destructive" : "outline"} size="sm"
          disabled={toggleStatus.isPending} onClick={() => toggleStatus.mutate()}>
          {details.data.account.isActive ? "Deactivate" : "Activate"}
        </Button>
      </div>

      <div className="space-y-3 border-t pt-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h3 className="font-semibold">Credentials</h3>
          <div className="flex items-end gap-2">
            <div>
              <label htmlFor="overlap-mins" className="text-xs">Overlap (min)</label>
              <Input id="overlap-mins" className="w-24" type="number" min={0} max={1440}
                value={overlapMinutes} onChange={e => setOverlapMinutes(e.target.value)}/>
            </div>
            <Button size="sm" disabled={rotate.isPending} onClick={() => rotate.mutate()}>Rotate credential</Button>
          </div>
        </div>
        <ul className="divide-y divide-slate-200 rounded-lg border bg-white px-3">
          {details.data.credentials.map(c => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
            <div>
              <p className="font-mono text-xs">{c.id}</p>
              <p className="text-slate-600">Expires {new Date(c.expiresAtUtc).toLocaleString()}</p>
            </div>
            {c.revokedAtUtc ? <span className="text-slate-500">Revoked</span> : (
              <Button variant="outline" size="xs" disabled={revoke.isPending} onClick={() => revoke.mutate(c.id)}>
                Revoke
              </Button>
            )}
          </li>)}
        </ul>
      </div>

      {canManageGrants && <div className="space-y-3 border-t pt-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Scoped permissions</h3>
          <Button variant="outline" size="xs" disabled={!permissions.data?.some(p => p.code === "identity.users.read")} onClick={addGrant}>
            + Add identity.users.read scope
          </Button>
        </div>
        <div className="space-y-2">
          {currentGrants.map((g, idx) => <div key={idx} className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">identity.users.read</span>
            <select aria-label="Service scope type" className="h-8 rounded-lg border border-input bg-white px-2 text-sm"
              value={g.scopeType} onChange={e => updateGrant(idx, e.target.value as ServiceScopeType)}>
              <option value="Organization">Organization</option>
              <option value="Department">Department</option>
            </select>
            {g.scopeType === "Department" && (departments.data ? (
              <select aria-label="Service department" className="h-8 rounded-lg border border-input bg-white px-2 text-sm"
                value={g.departmentId ?? ""} onChange={e => updateGrant(idx, "Department", e.target.value)}>
                <option value="">Select department</option>
                {departments.data.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            ) : (
              <Input aria-label="Service department ID" className="w-60" placeholder="Department GUID"
                value={g.departmentId ?? ""} onChange={e => updateGrant(idx, "Department", e.target.value)}/>
            ))}
            <Button variant="ghost" size="xs" onClick={() => removeGrant(idx)}>Remove</Button>
          </div>)}
          {!currentGrants.length && <p className="text-sm text-slate-600">No permissions assigned.</p>}
        </div>
        <Button size="sm" disabled={savePermissions.isPending} onClick={() => savePermissions.mutate()}>
          {savePermissions.isPending ? "Saving…" : "Save permissions"}
        </Button>
      </div>}
    </>}
  </section>
}

export default function ServiceAccountsPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [issuedSecret, setIssuedSecret] = useState<IssuedServiceCredential | null>(null)

  const accounts = useQuery({
    queryKey: ["identity", "service-accounts", page, identityPageSize, search],
    queryFn: ({ signal }) => getServiceAccounts(page, signal, search),
    retry: false,
  })

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["identity", "service-accounts"] })

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1>Service accounts</h1>
      <Button variant={showCreate ? "outline" : "default"} onClick={() => setShowCreate(v => !v)}>
        {showCreate ? "Hide create form" : "New service account"}
      </Button>
    </div>

    {issuedSecret && <SecretBanner issued={issuedSecret} onDismiss={() => setIssuedSecret(null)}/>}
    {showCreate && <CreateServiceAccountForm onCreated={issued => {
      setShowCreate(false)
      setIssuedSecret(issued)
      setSelectedId(issued.id)
      refresh()
    }}/>}

    {selectedId && <ServiceAccountDetailPanel key={selectedId} accountId={selectedId}
      onRotated={setIssuedSecret} onChanged={refresh} onClose={() => setSelectedId(null)}/>}

    {accounts.isPending ? <p role="status">Loading service accounts…</p> :
      accounts.isError ? <div className="space-y-3">
        <p role="alert">{accounts.error.message}</p>
        <Button onClick={() => accounts.refetch()} disabled={accounts.isFetching}>Retry</Button>
      </div> :
      <>
        <div className="relative">
          <Search size={17} className="absolute left-3 top-3 text-slate-500" aria-hidden/>
          <Input className="h-10 pl-10" type="search" aria-label="Search service accounts" placeholder="Search service accounts"
            value={search} onChange={e => { setPage(1); setSearch(e.target.value) }}/>
        </div>
        <ul className="divide-y divide-slate-200">
          {accounts.data.items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-4">
            <div>
              <span className="font-medium">{item.name}</span>
              <p className="font-mono text-xs text-slate-600">{item.clientId}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-slate-600">{item.isActive ? "Active" : "Inactive"}</span>
              <Button variant="outline" size="sm" onClick={() => setSelectedId(item.id)}>Manage</Button>
            </div>
          </li>)}
        </ul>
        {!accounts.data.items.length && <p role="status">{search ? "No matching results." : "No records yet."}</p>}
        <nav aria-label="Service account pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span>Page {page} · {accounts.data.total} total</span>
          <Button variant="outline" disabled={page * identityPageSize >= accounts.data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
        </nav>
      </>}
  </div>
}
