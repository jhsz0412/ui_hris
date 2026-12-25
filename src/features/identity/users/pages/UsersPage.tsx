import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Lock, Pencil, Plus, Power, PowerOff, SearchX, Trash2, Users } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { identityPageSize } from "@/features/identity/directory"
import { getRoles } from "@/features/identity/roles/api/role-api"
import CreateUserDialog from "@/features/identity/users/components/CreateUserDialog"
import DeleteUserDialog from "@/features/identity/users/components/DeleteUserDialog"
import {
  getUserSessions,
  getUsers,
  inviteUser,
  provisionUserSso,
  resetUserMfa,
  revokeUserSession,
  setUserRoles,
  setUserStatus,
  unlockUser,
  updateUser,
} from "@/features/identity/users/api/user-api"
import {
  updateUserSchema,
  userScopeLabels,
  type RoleGrant,
  type UpdateUserInput,
  type User,
  type UserScopeType,
} from "@/features/identity/users/schemas/user-schema"
import { getDepartments } from "@/features/organization/departments/api/department-api"
import { getEmployees } from "@/features/organization/employees/api/employee-api"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

type StatusFilter = "all" | "active" | "inactive" | "locked"

const statusOptions: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "locked", label: "Locked" },
]

function StatCard({ label, value, icon }: {
  label: string
  value: number
  icon: React.ReactNode
}) {
  return <Card>
    <CardContent className="flex items-center justify-between gap-4 p-5">
      <div>
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      </div>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground" aria-hidden="true">
        {icon}
      </span>
    </CardContent>
  </Card>
}

function UserDetailPanel({ user, onChanged, onClose }: { user: User; onChanged: () => void; onClose: () => void }) {
  const canManage = usePermission("identity.users.manage")
  const canManageGrants = usePermission("identity.grants.manage")
  const canResetMfa = usePermission("identity.mfa.manage") && canManageGrants
  const canManageSessions = usePermission("identity.sessions.manage")
  const canReadRoles = usePermission("identity.roles.read")
  const canReadDepartments = usePermission("departments.read")
  const canReadEmployees = usePermission("employees.read")

  const roles = useQuery({ queryKey: ["identity", "roles"], queryFn: ({ signal }) => getRoles(signal), enabled: canReadRoles, retry: false })
  const departments = useQuery({ queryKey: ["organization", "departments"], queryFn: ({ signal }) => getDepartments(signal), enabled: canReadDepartments, retry: false })
  const employees = useQuery({ queryKey: ["organization", "employees"], queryFn: ({ signal }) => getEmployees(signal), enabled: canReadEmployees, retry: false })

  const [sessionPage, setSessionPage] = useState(1)
  const sessions = useQuery({
    queryKey: ["identity", "user-sessions", user.id, sessionPage],
    queryFn: ({ signal }) => getUserSessions(user.id, sessionPage, signal),
    enabled: canManageSessions,
    retry: false,
  })

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(updateUserSchema),
    values: {
      email: user.email ?? "",
      employeeId: user.employeeId ?? "",
      mustChangePassword: user.mustChangePassword,
    },
  })

  const [statusReason, setStatusReason] = useState("")
  const [assignments, setAssignments] = useState<RoleGrant[]>(() => user.assignments)
  const [ssoProvider, setSsoProvider] = useState("")
  const [ssoIssuer, setSsoIssuer] = useState("")
  const [ssoSubject, setSsoSubject] = useState("")
  const [notice, setNotice] = useState("")

  const saveProfile = useMutation({
    mutationFn: (values: UpdateUserInput) => updateUser(user.id, {
      email: values.email || null,
      employeeId: values.employeeId || null,
      mustChangePassword: values.mustChangePassword,
      rowVersion: user.rowVersion,
    }),
    onSuccess: () => { setNotice("User updated."); onChanged() },
  })
  const toggleStatus = useMutation({
    mutationFn: () => setUserStatus(user.id, { isActive: !user.isActive, reason: statusReason || null, rowVersion: user.rowVersion }),
    onSuccess: () => { setNotice(user.isActive ? "User deactivated." : "User activated."); onChanged() },
  })
  const unlock = useMutation({
    mutationFn: () => unlockUser(user.id, user.rowVersion),
    onSuccess: () => { setNotice("User unlocked."); onChanged() },
  })
  const invite = useMutation({
    mutationFn: () => inviteUser(user.id, user.rowVersion),
    onSuccess: () => setNotice("Invitation sent."),
  })
  const saveRoles = useMutation({
    mutationFn: () => setUserRoles(user.id, assignments, user.rowVersion),
    onSuccess: () => { setNotice("Roles and scopes saved."); onChanged() },
  })
  const resetMfa = useMutation({
    mutationFn: () => resetUserMfa(user.id),
    onSuccess: () => setNotice("MFA reset for user."),
  })
  const revokeSession = useMutation({
    mutationFn: (sessionId: string) => revokeUserSession(user.id, sessionId),
    onSuccess: () => { setNotice("Session revoked."); void sessions.refetch() },
  })
  const provisionSso = useMutation({
    mutationFn: () => provisionUserSso(ssoProvider.trim(), user.id, { issuer: ssoIssuer.trim(), subject: ssoSubject.trim() }),
    onSuccess: () => { setNotice("External login provisioned."); setSsoIssuer(""); setSsoSubject("") },
  })

  const activeError = saveProfile.error?.message || toggleStatus.error?.message ||
    unlock.error?.message || invite.error?.message || saveRoles.error?.message || resetMfa.error?.message ||
    revokeSession.error?.message || provisionSso.error?.message

  function toggleRole(roleId: string) {
    setAssignments(current => current.some(a => a.roleId === roleId)
      ? current.filter(a => a.roleId !== roleId)
      : [...current, { roleId, scopes: [{ scopeType: 4, departmentId: null }] }])
  }

  function addScope(roleId: string) {
    setAssignments(current => current.map(a =>
      a.roleId === roleId ? { ...a, scopes: [...a.scopes, { scopeType: 1, departmentId: null }] } : a))
  }

  function updateScope(roleId: string, index: number, scopeType: UserScopeType, departmentId?: string | null) {
    setAssignments(current => current.map(a => a.roleId !== roleId ? a : {
      ...a,
      scopes: a.scopes.map((s, idx) => idx !== index ? s : {
        scopeType,
        departmentId: scopeType === 3 ? (departmentId ?? s.departmentId ?? departments.data?.[0]?.id ?? "") : null,
      }),
    }))
  }

  function removeScope(roleId: string, index: number) {
    setAssignments(current => current.map(a =>
      a.roleId !== roleId ? a : { ...a, scopes: a.scopes.filter((_, idx) => idx !== index) }))
  }

  return (
    <Dialog title={user.username} description={`${user.isActive ? "Active" : "Inactive"}${user.lockoutEndAtUtc ? " · Locked" : ""}`} onClose={onClose} size="xl">
      <div className="space-y-6">
        {notice && <Alert variant="success" role="status">{notice}</Alert>}
        {activeError && <Alert variant="destructive">{activeError}</Alert>}

        {canManage && (
          <form className="space-y-4 border-t border-border pt-4" onSubmit={handleSubmit(values => saveProfile.mutate(values))}>
            <h3 className="font-semibold text-foreground">Account profile</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Email" htmlFor="edit-email" error={errors.email?.message}>
                <Input id="edit-email" type="email" {...register("email")}/>
              </FormField>
              <FormField label="Employee ID" htmlFor="edit-emp" error={errors.employeeId?.message}>
                {canReadEmployees && employees.data ? (
                  <Select id="edit-emp" {...register("employeeId")}>
                    <option value="">No linked employee</option>
                    {employees.data.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.employeeNumber} · {emp.firstName} {emp.lastName}</option>
                    ))}
                  </Select>
                ) : (
                  <Input id="edit-emp" {...register("employeeId")}/>
                )}
              </FormField>
            </div>
            <Label htmlFor="edit-must-change" className="flex items-center gap-2 font-normal">
              <Checkbox id="edit-must-change" {...register("mustChangePassword")}/> Must change password
            </Label>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saveProfile.isPending}>Save profile</Button>
              <Button type="button" variant="outline" disabled={unlock.isPending} onClick={() => unlock.mutate()}>Unlock</Button>
              <Button type="button" variant="outline" disabled={invite.isPending} onClick={() => invite.mutate()}>Send invite</Button>
              {canResetMfa && <Button type="button" variant="outline" disabled={resetMfa.isPending} onClick={() => resetMfa.mutate()}>Reset MFA</Button>}
            </div>
            <div className="flex flex-wrap items-end gap-2 pt-2">
              <div className="min-w-48 flex-1">
                <Label htmlFor="status-reason">Status change reason</Label>
                <Input id="status-reason" value={statusReason} onChange={e => setStatusReason(e.target.value)} placeholder="Optional reason"/>
              </div>
              <Button type="button" variant={user.isActive ? "destructive" : "outline"} disabled={toggleStatus.isPending} onClick={() => toggleStatus.mutate()}>
                {user.isActive ? "Deactivate user" : "Activate user"}
              </Button>
            </div>
          </form>
        )}

        {canManage && canManageGrants && roles.data && <div className="space-y-4 border-t border-border pt-4">
          <h3 className="font-semibold text-foreground">Roles &amp; data scopes</h3>
          <div className="space-y-3">
            {roles.data.map(role => {
              const current = assignments.find(a => a.roleId === role.id)
              return <div key={role.id} className="rounded-lg border border-border bg-card p-3">
                <Label className="mb-0 flex items-center gap-2 font-medium">
                  <Checkbox checked={!!current} onChange={() => toggleRole(role.id)}/>
                  {role.name} {role.isSystemRole ? "(System)" : ""}
                </Label>
                {current && <div className="mt-3 space-y-2 pl-6">
                  {current.scopes.map((scope, idx) => <div key={idx} className="flex flex-wrap items-center gap-2">
                    <Select aria-label="Scope type" className="w-auto"
                      value={scope.scopeType}
                      onChange={e => updateScope(role.id, idx, Number(e.target.value) as UserScopeType)}>
                      {([1, 2, 3, 4] as UserScopeType[]).map(type => (
                        <option key={type} value={type}>{userScopeLabels[type]}</option>
                      ))}
                    </Select>
                    {scope.scopeType === 3 && (departments.data ? (
                      <Select aria-label="Department" className="w-auto"
                        value={scope.departmentId ?? ""}
                        onChange={e => updateScope(role.id, idx, 3, e.target.value)}>
                        <option value="">Select department</option>
                        {departments.data.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </Select>
                    ) : (
                      <Input aria-label="Department ID" className="w-60" placeholder="Department GUID"
                        value={scope.departmentId ?? ""}
                        onChange={e => updateScope(role.id, idx, 3, e.target.value)}/>
                    ))}
                    {current.scopes.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeScope(role.id, idx)}>Remove</Button>
                    )}
                  </div>)}
                  <Button type="button" variant="outline" size="xs" onClick={() => addScope(role.id)}>+ Add scope</Button>
                </div>}
              </div>
            })}
          </div>
          <Button type="button" disabled={saveRoles.isPending} onClick={() => saveRoles.mutate()}>
            {saveRoles.isPending ? "Saving…" : "Save role assignments"}
          </Button>
        </div>}

        {canManage && canManageGrants && <form className="space-y-3 border-t border-border pt-4"
          onSubmit={e => { e.preventDefault(); provisionSso.mutate() }}>
          <h3 className="font-semibold text-foreground">Provision external SSO login</h3>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input placeholder="Provider key" value={ssoProvider} onChange={e => setSsoProvider(e.target.value)}/>
            <Input placeholder="OIDC Issuer URL" value={ssoIssuer} onChange={e => setSsoIssuer(e.target.value)}/>
            <Input placeholder="OIDC Subject" value={ssoSubject} onChange={e => setSsoSubject(e.target.value)}/>
          </div>
          <Button type="submit" variant="outline" size="sm"
            disabled={provisionSso.isPending || !ssoProvider.trim() || !ssoIssuer.trim() || !ssoSubject.trim()}>
            Provision SSO
          </Button>
        </form>}

        {canManageSessions && <div className="space-y-3 border-t border-border pt-4">
          <h3 className="font-semibold text-foreground">User sessions</h3>
          {sessions.isPending ? <p role="status">Loading sessions…</p> :
            sessions.isError ? <Alert variant="destructive">{sessions.error.message}</Alert> :
            <>
              <ul className="divide-y divide-border rounded-lg border border-border bg-card px-3">
                {sessions.data.items.map(s => <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-medium">{s.deviceLabel || s.authenticationMethod}</p>
                    <p className="text-muted-foreground">{new Date(s.authenticatedAtUtc).toLocaleString()}</p>
                  </div>
                  {s.revokedAtUtc ? <span className="text-muted-foreground">Revoked</span> : (
                    <Button variant="outline" size="xs" disabled={revokeSession.isPending} onClick={() => revokeSession.mutate(s.id)}>
                      Revoke
                    </Button>
                  )}
                </li>)}
              </ul>
              {!sessions.data.items.length && <p className="text-sm text-muted-foreground">No sessions recorded.</p>}
              {sessions.data.total > identityPageSize && <div className="flex items-center justify-between text-xs">
                <Button variant="outline" size="xs" disabled={sessionPage <= 1} onClick={() => setSessionPage(p => p - 1)}>Previous</Button>
                <span>Page {sessionPage}</span>
                <Button variant="outline" size="xs" disabled={sessionPage * identityPageSize >= sessions.data.total}
                  onClick={() => setSessionPage(p => p + 1)}>Next</Button>
              </div>}
            </>}
        </div>}
      </div>
    </Dialog>
  )
}

export default function UsersPage() {
  const canManage = usePermission("identity.users.manage")
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [notice, setNotice] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null)

  const users = useQuery({
    queryKey: ["identity", "users", page, identityPageSize, search],
    queryFn: ({ signal }) => getUsers(page, signal, search),
    retry: false,
  })

  const items = users.data?.items ?? []
  const total = users.data?.total ?? 0
  const active = items.filter(user => user.isActive).length
  const inactive = items.length - active
  const locked = items.filter(user => !!user.lockoutEndAtUtc).length

  const term = search.trim().toLowerCase()
  const rows = items.filter(user => {
    if (statusFilter === "active" && !user.isActive) return false
    if (statusFilter === "inactive" && user.isActive) return false
    if (statusFilter === "locked" && !user.lockoutEndAtUtc) return false
    if (!term) return true
    return [user.username, user.email ?? "", user.isActive ? "active" : "inactive"]
      .some(value => value.toLowerCase().includes(term))
  })
  const hasFilters = term !== "" || statusFilter !== "all"
  const filteredCountLabel = `Showing ${rows.length} of ${total} ${total === 1 ? "user" : "users"}`
  const selectedUser = items.find(user => user.id === selectedId) ?? null
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["identity", "users"] })

  function changeSearch(value: string) {
    setSearch(value)
    setPage(1)
  }

  function clearFilters() {
    setSearch("")
    setPage(1)
    setStatusFilter("all")
  }

  return <div className="space-y-6">
    <PageHeader
      title="Users"
      description="Manage user accounts, status, role scopes, and sessions."
      actions={canManage && (
        <Button onClick={() => setShowCreate(true)}>
          <Plus size={15} aria-hidden="true"/> New user
        </Button>
      )}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {!canManage && <Alert variant="info" role="status">
      You have read-only access to users. Contact an administrator to make changes.
    </Alert>}

    {showCreate && <CreateUserDialog
      onClose={() => setShowCreate(false)}
      onCreated={message => {
        setShowCreate(false)
        setNotice(message)
      }}
    />}

    {selectedUser && <UserDetailPanel key={selectedUser.id + selectedUser.rowVersion}
      user={selectedUser} onChanged={refresh} onClose={() => setSelectedId(null)}/>}

    {deleteTarget && <DeleteUserDialog
      key={deleteTarget.id}
      user={deleteTarget}
      onClose={() => setDeleteTarget(null)}
      onDeleted={() => {
        setDeleteTarget(null)
        setNotice("User deleted.")
      }}
    />}

    {users.isPending ? <p role="status">Loading users…</p> :
      users.isError ? <div className="space-y-3">
        <Alert variant="destructive">{users.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => users.refetch()} disabled={users.isFetching}>Retry</Button>
      </div> :
      <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total users" value={total} icon={<Users size={18}/>}/>
          <StatCard label="Active on this page" value={active} icon={<Power size={18}/>}/>
          <StatCard label="Inactive on this page" value={inactive} icon={<PowerOff size={18}/>}/>
          <StatCard label="Locked on this page" value={locked} icon={<Lock size={18}/>}/>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_12rem_auto] lg:items-end">
              <div className="space-y-1">
                <Label htmlFor="user-search">Search users</Label>
                <SearchInput
                  id="user-search"
                  label="Search users"
                  placeholder="Search this page or server by username"
                  value={search}
                  onChange={changeSearch}
                  inputClassName="h-8"
                />
              </div>
              <FormField label="Status" htmlFor="user-status-filter">
                <Select
                  id="user-status-filter"
                  value={statusFilter}
                  onChange={event => setStatusFilter(event.target.value as StatusFilter)}
                >
                  {statusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </Select>
              </FormField>
              <Button
                type="button"
                variant="ghost"
                onClick={clearFilters}
                disabled={!hasFilters}
                className="justify-self-start lg:justify-self-end"
              >
                Clear filters
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">User directory</h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">{filteredCountLabel}</p>
          </div>
        </div>

        {rows.length > 0 ? <ul className="space-y-3" aria-label="Users">
          {rows.map(item => <li key={item.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="break-words font-semibold text-foreground">{item.username}</p>
                  <Badge variant={item.isActive ? "success" : "destructive"}>
                    {item.isActive ? "Active" : "Inactive"}
                  </Badge>
                  {item.lockoutEndAtUtc && <Badge variant="warning">Locked</Badge>}
                  {item.mustChangePassword && <Badge variant="outline">Password change required</Badge>}
                </div>
                {item.email && <p className="break-words text-sm text-muted-foreground">{item.email}</p>}
                <p className="text-xs text-muted-foreground">
                  {item.roleIds.length} {item.roleIds.length === 1 ? "role" : "roles"}
                </p>
              </div>
              {(canManage || item.roleIds.length > 0) && <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Manage user ${item.username}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <Pencil size={14} aria-hidden="true"/> Manage
                </Button>
                {canManage && <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  aria-label={`Delete user ${item.username}`}
                  onClick={() => setDeleteTarget(item)}
                >
                  <Trash2 size={14} aria-hidden="true"/> Delete
                </Button>}
              </div>}
            </div>
          </li>)}
        </ul> : <EmptyState
          icon={hasFilters ? <SearchX size={22} aria-hidden="true"/> : <Users size={22} aria-hidden="true"/>}
          title={hasFilters ? "No matching results." : "No records yet."}
          description={hasFilters
            ? "Try adjusting your search or filters."
            : "Create a user to give someone access to the portal."}
          action={hasFilters
            ? <Button variant="outline" onClick={clearFilters}>Reset filters</Button>
            : canManage
              ? <Button onClick={() => setShowCreate(true)}><Plus size={15} aria-hidden="true"/> Create user</Button>
              : undefined}
        />}
        <Pagination page={page} pageSize={identityPageSize} total={total} onChange={setPage} />
      </>
    }
  </div>
}
