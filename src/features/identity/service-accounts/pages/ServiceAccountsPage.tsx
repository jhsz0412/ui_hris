import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { FormSearchableSelect } from "@/components/ui/form-searchable-select"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import Dialog from "@/components/ui/dialog"

function SecretBanner({ issued, onDismiss }: { issued: IssuedServiceCredential; onDismiss: () => void }) {
  return <section role="status" className="space-y-2 rounded-lg border border-primary/30 bg-accent p-4 text-sm text-foreground">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-base font-semibold text-foreground">Copy service secret now</h2>
      <Button variant="outline" size="xs" onClick={onDismiss}>Dismiss</Button>
    </div>
    <p>This client secret is shown only once. Store it in deployment secret storage.</p>
    <p><span className="font-medium">Client ID:</span> <code className="font-mono">{issued.clientId}</code></p>
    <p><span className="font-medium">Client Secret:</span> <code className="break-all font-mono">{issued.clientSecret}</code></p>
  </section>
}

function CreateServiceAccountForm({ onCreated }: { onCreated: (issued: IssuedServiceCredential) => void }) {
  const canReadUsers = usePermission("identity.users.read")
  const [ownerSearch, setOwnerSearch] = useState("")
  const [ownerTerm, setOwnerTerm] = useState("")
  const [ownerLabel, setOwnerLabel] = useState<string>()
  useEffect(() => {
    const timer = window.setTimeout(() => setOwnerTerm(ownerSearch.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [ownerSearch])
  const users = useQuery({
    queryKey: ["identity", "users-owners", ownerTerm],
    queryFn: ({ signal }) => getUsers(1, signal, ownerTerm),
    enabled: canReadUsers,
    retry: false,
  })
  const searching = ownerSearch.trim() !== ownerTerm || users.isPending
  const ownerOptions = searching ? [] : users.data?.items.filter(user => user.isActive)
    .map(user => ({ value: user.id, label: user.username })) ?? []
  const { register, control, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(createServiceAccountSchema),
    defaultValues: { name: "", description: "", ownerUserId: "" },
  })
  const create = useMutation({
    mutationFn: (values: CreateServiceAccountInput) => createServiceAccount(values),
    onSuccess: issued => { reset(); setOwnerLabel(undefined); onCreated(issued) },
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Create service account</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit(values => create.mutate(values))}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" htmlFor="svc-name" error={errors.name?.message}>
              <Input id="svc-name" {...register("name")}/>
            </FormField>
            <FormField label="Owner user" htmlFor="svc-owner" error={errors.ownerUserId?.message}>
              {canReadUsers ? (
                <FormSearchableSelect id="svc-owner" control={control} name="ownerUserId" placeholder="Search usernames"
                  options={ownerOptions} onSearchChange={setOwnerSearch} selectedLabel={ownerLabel}
                  onSelection={id => setOwnerLabel(ownerOptions.find(option => option.value === id)?.label)}
                  emptyMessage={searching ? "Searching users…" : users.isError ? "Could not load users. Try another search." : "No matching active users."} />
              ) : (
                <Input id="svc-owner" placeholder="Owner user GUID" {...register("ownerUserId")}/>
              )}
            </FormField>
            <FormField label="Description" htmlFor="svc-desc" error={errors.description?.message} className="sm:col-span-2">
              <Input id="svc-desc" {...register("description")}/>
            </FormField>
          </div>
          {create.error && <Alert variant="destructive">{create.error.message}</Alert>}
          <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create service account"}</Button>
        </form>
      </CardContent>
    </Card>
  )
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

  return (
    <Dialog title={details.data?.account.name ?? "Service account"} description={details.data?.account.clientId} onClose={onClose} size="xl">
      <div className="space-y-6">
        {notice && <Alert variant="success" role="status">{notice}</Alert>}
        {error && <Alert variant="destructive">{error}</Alert>}
        {details.isPending ? <LoadingState className="p-0">Loading details…</LoadingState> : details.data && <>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>Client ID: <code className="font-mono">{details.data.account.clientId}</code></span>
            <Badge variant={details.data.account.isActive ? "success" : "destructive"} className="text-[10px] px-2 py-0.5">
              {details.data.account.isActive ? "Active" : "Inactive"}
            </Badge>
            <Button variant={details.data.account.isActive ? "destructive" : "outline"} size="sm"
              disabled={toggleStatus.isPending} onClick={() => toggleStatus.mutate()}>
              {details.data.account.isActive ? "Deactivate" : "Activate"}
            </Button>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">Credentials</h3>
              <div className="flex items-end gap-2">
                <div>
                  <FormField label="Overlap (min)" htmlFor="overlap-mins">
                    <Input id="overlap-mins" className="w-24" type="number" min={0} max={1440}
                    value={overlapMinutes} onChange={e => setOverlapMinutes(e.target.value)}/>
                  </FormField>
                </div>
                <Button size="sm" disabled={rotate.isPending} onClick={() => rotate.mutate()}>Rotate credential</Button>
              </div>
            </div>
            <ul className="divide-y divide-border rounded-lg border border-border bg-card px-3">
              {details.data.credentials.map(c => <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <p className="font-mono text-xs">{c.id}</p>
                  <p className="text-muted-foreground">Expires {new Date(c.expiresAtUtc).toLocaleString()}</p>
                </div>
                {c.revokedAtUtc ? <span className="text-muted-foreground">Revoked</span> : (
                  <Button variant="outline" size="xs" disabled={revoke.isPending} onClick={() => revoke.mutate(c.id)}>
                    Revoke
                  </Button>
                )}
              </li>)}
            </ul>
          </div>

          {canManageGrants && <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground">Scoped permissions</h3>
              <Button variant="outline" size="xs" disabled={!permissions.data?.some(p => p.code === "identity.users.read")} onClick={addGrant}>
                + Add identity.users.read scope
              </Button>
            </div>
            <div className="space-y-2">
              {currentGrants.map((g, idx) => <div key={idx} className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-foreground">identity.users.read</span>
                <Select aria-label="Service scope type" className="w-auto"
                  value={g.scopeType} onChange={e => updateGrant(idx, e.target.value as ServiceScopeType)}>
                  <option value="Organization">Organization</option>
                  <option value="Department">Department</option>
                </Select>
                {g.scopeType === "Department" && (departments.data ? (
                  <SearchableSelect aria-label="Service department" className="w-auto" value={g.departmentId ?? ""}
                    onValueChange={nextValue => updateGrant(idx, "Department", nextValue)} placeholder="Select department"
                    options={departments.data.map(d => ({ value: d.id, label: d.name }))} />
                ) : (
                  <Input aria-label="Service department ID" className="w-60" placeholder="Department GUID"
                    value={g.departmentId ?? ""} onChange={e => updateGrant(idx, "Department", e.target.value)}/>
                ))}
                <Button variant="ghost" size="xs" onClick={() => removeGrant(idx)}>Remove</Button>
              </div>)}
              {!currentGrants.length && <p className="text-sm text-muted-foreground">No permissions assigned.</p>}
            </div>
            <Button size="sm" disabled={savePermissions.isPending} onClick={() => savePermissions.mutate()}>
              {savePermissions.isPending ? "Saving…" : "Save permissions"}
            </Button>
          </div>}
        </>}
      </div>
    </Dialog>
  )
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
    <PageHeader
      title="Service accounts"
      description="Manage application identities, credentials, and permission scopes."
      actions={(
        <Button variant={showCreate ? "outline" : "default"} onClick={() => setShowCreate(v => !v)}>
          {showCreate ? "Hide create form" : "New service account"}
        </Button>
      )}
    />

    {issuedSecret && <SecretBanner issued={issuedSecret} onDismiss={() => setIssuedSecret(null)}/>}
    {showCreate && <CreateServiceAccountForm onCreated={issued => {
      setShowCreate(false)
      setIssuedSecret(issued)
      setSelectedId(issued.id)
      refresh()
    }}/>}

    {selectedId && <ServiceAccountDetailPanel key={selectedId} accountId={selectedId}
      onRotated={setIssuedSecret} onChanged={refresh} onClose={() => setSelectedId(null)}/>}

    {accounts.isPending ? <LoadingState className="p-0">Loading service accounts…</LoadingState> :
      accounts.isError ? <div className="space-y-3">
        <Alert variant="destructive">{accounts.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => accounts.refetch()} disabled={accounts.isFetching}>Retry</Button>
      </div> :
      <DirectorySurface title="Service account directory"
        summary={`Showing ${accounts.data.items.length} of ${accounts.data.total} ${accounts.data.total === 1 ? "service account" : "service accounts"}`}
        toolbar={<SearchInput label="Search service accounts" placeholder="Search service accounts" value={search}
          className="w-full sm:w-64" onChange={value => { setPage(1); setSearch(value) }}/>}
        footer={<Pagination page={page} pageSize={identityPageSize} total={accounts.data.total} onChange={setPage}/>}
      >
        {accounts.data.items.length > 0 ? <DirectoryRows rows={accounts.data.items} label="Service accounts" columns={[
          { key: "account", label: "Service account", primary: true, cell: item => <>
            <p className="font-semibold">{item.name}</p>
            <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground">{item.clientId}</p>
            {item.description && <p className="mt-1 text-muted-foreground">{item.description}</p>}
          </> },
          { key: "state", label: "State", width: "6rem", cell: item => <DirectoryState active={item.isActive}/> },
          { key: "actions", label: "Actions", width: "4rem", actions: true, cell: item =>
            <DirectoryActions label={item.name} onView={() => setSelectedId(item.id)} viewLabel={`Manage service account ${item.name}`}/>
          },
        ]}/> : <div className="p-5 sm:p-6"><EmptyState
          title={search ? "No matching results." : "No records yet."}
          description={search ? "Try adjusting your search terms." : "Create a service account to get started."}
          action={<Button onClick={() => setShowCreate(true)}>Create service account</Button>}
        /></div>}
      </DirectorySurface>}
  </div>
}
