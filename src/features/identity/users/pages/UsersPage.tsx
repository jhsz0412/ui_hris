import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { usePermission } from "@/features/auth/hooks/use-account"
import { identityPageSize } from "@/features/identity/directory"
import { getRoles } from "@/features/identity/roles/api/role-api"
import {
  createUser,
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
  createUserSchema,
  updateUserSchema,
  userScopeLabels,
  type CreateUserInput,
  type RoleGrant,
  type UpdateUserInput,
  type User,
  type UserScopeType,
} from "@/features/identity/users/schemas/user-schema"
import { getDepartments } from "@/features/organization/departments/api/department-api"
import { getEmployees } from "@/features/organization/employees/api/employee-api"

function CreateUserPanel({ onCreated }: { onCreated: () => void }) {
  const canReadEmployees = usePermission("employees.read")
  const employees = useQuery({
    queryKey: ["organization", "employees"],
    queryFn: ({ signal }) => getEmployees(signal),
    enabled: canReadEmployees,
    retry: false,
  })
  const { register, control, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: { username: "", password: "", email: "", employeeId: "", mustChangePassword: false, invite: false },
  })
  const isInvite = useWatch({ control, name: "invite" })
  const create = useMutation({
    mutationFn: (values: CreateUserInput) => createUser(values),
    onSuccess: () => {
      reset()
      onCreated()
    },
  })
  const error = errors.username?.message || errors.password?.message || errors.email?.message || create.error?.message

  return <form className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5"
    onSubmit={handleSubmit(values => create.mutate(values))}>
    <h2 className="text-lg font-semibold">Create user</h2>
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="new-username" className="text-sm font-medium">Username</label>
        <Input id="new-username" {...register("username")}/>
      </div>
      <div>
        <label htmlFor="new-email" className="text-sm font-medium">Email</label>
        <Input id="new-email" type="email" {...register("email")}/>
      </div>
      {!isInvite && <div>
        <label htmlFor="new-password" className="text-sm font-medium">Initial password (optional for SSO-only)</label>
        <Input id="new-password" type="password" autoComplete="new-password" {...register("password")}/>
      </div>}
      <div>
        <label htmlFor="new-employee" className="text-sm font-medium">Employee link (optional)</label>
        {canReadEmployees && employees.data ? (
          <select id="new-employee" className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm" {...register("employeeId")}>
            <option value="">No linked employee</option>
            {employees.data.map(emp => (
              <option key={emp.id} value={emp.id}>{emp.employeeNumber} · {emp.firstName} {emp.lastName}</option>
            ))}
          </select>
        ) : (
          <Input id="new-employee" placeholder="Employee GUID" {...register("employeeId")}/>
        )}
      </div>
    </div>
    <div className="flex flex-wrap gap-5 text-sm">
      <label className="flex items-center gap-2">
        <input type="checkbox" {...register("invite")}/> Send email invitation instead of password
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" {...register("mustChangePassword")}/> Require password change on next login
      </label>
    </div>
    {error && <p role="alert">{error}</p>}
    <Button type="submit" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create user"}</Button>
  </form>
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

  const activeError = errors.email?.message || saveProfile.error?.message || toggleStatus.error?.message ||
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

  return <section className="space-y-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-xl font-semibold">{user.username}</h2>
        <p className="text-sm text-slate-600">{user.isActive ? "Active" : "Inactive"}{user.lockoutEndAtUtc ? " · Locked" : ""}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onClose}>Close</Button>
    </div>
    {notice && <p role="status" className="text-sm font-medium text-teal-700">{notice}</p>}
    {activeError && <p role="alert">{activeError}</p>}

    {canManage && <form className="space-y-4 border-t pt-4" onSubmit={handleSubmit(values => saveProfile.mutate(values))}>
      <h3 className="font-semibold">Account profile</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-email" className="text-sm">Email</label>
          <Input id="edit-email" type="email" {...register("email")}/>
        </div>
        <div>
          <label htmlFor="edit-emp" className="text-sm">Employee ID</label>
          {canReadEmployees && employees.data ? (
            <select id="edit-emp" className="h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm" {...register("employeeId")}>
              <option value="">No linked employee</option>
              {employees.data.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.employeeNumber} · {emp.firstName} {emp.lastName}</option>
              ))}
            </select>
          ) : (
            <Input id="edit-emp" {...register("employeeId")}/>
          )}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" {...register("mustChangePassword")}/> Must change password
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saveProfile.isPending}>Save profile</Button>
        <Button type="button" variant="outline" disabled={unlock.isPending} onClick={() => unlock.mutate()}>Unlock</Button>
        <Button type="button" variant="outline" disabled={invite.isPending} onClick={() => invite.mutate()}>Send invite</Button>
        {canResetMfa && <Button type="button" variant="outline" disabled={resetMfa.isPending} onClick={() => resetMfa.mutate()}>Reset MFA</Button>}
      </div>
      <div className="flex flex-wrap items-end gap-2 pt-2">
        <div className="min-w-48 flex-1">
          <label htmlFor="status-reason" className="text-sm">Status change reason</label>
          <Input id="status-reason" value={statusReason} onChange={e => setStatusReason(e.target.value)} placeholder="Optional reason"/>
        </div>
        <Button type="button" variant={user.isActive ? "destructive" : "outline"} disabled={toggleStatus.isPending} onClick={() => toggleStatus.mutate()}>
          {user.isActive ? "Deactivate user" : "Activate user"}
        </Button>
      </div>
    </form>}

    {canManage && canManageGrants && roles.data && <div className="space-y-4 border-t pt-4">
      <h3 className="font-semibold">Roles &amp; data scopes</h3>
      <div className="space-y-3">
        {roles.data.map(role => {
          const current = assignments.find(a => a.roleId === role.id)
          return <div key={role.id} className="rounded-lg border border-slate-200 bg-white p-3">
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={!!current} onChange={() => toggleRole(role.id)}/>
              {role.name} {role.isSystemRole ? "(System)" : ""}
            </label>
            {current && <div className="mt-3 space-y-2 pl-6">
              {current.scopes.map((scope, idx) => <div key={idx} className="flex flex-wrap items-center gap-2">
                <select aria-label="Scope type" className="h-8 rounded-lg border border-input bg-white px-2 text-sm"
                  value={scope.scopeType}
                  onChange={e => updateScope(role.id, idx, Number(e.target.value) as UserScopeType)}>
                  {([1, 2, 3, 4] as UserScopeType[]).map(type => (
                    <option key={type} value={type}>{userScopeLabels[type]}</option>
                  ))}
                </select>
                {scope.scopeType === 3 && (departments.data ? (
                  <select aria-label="Department" className="h-8 rounded-lg border border-input bg-white px-2 text-sm"
                    value={scope.departmentId ?? ""}
                    onChange={e => updateScope(role.id, idx, 3, e.target.value)}>
                    <option value="">Select department</option>
                    {departments.data.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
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

    {canManage && canManageGrants && <form className="space-y-3 border-t pt-4"
      onSubmit={e => { e.preventDefault(); provisionSso.mutate() }}>
      <h3 className="font-semibold">Provision external SSO login</h3>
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

    {canManageSessions && <div className="space-y-3 border-t pt-4">
      <h3 className="font-semibold">User sessions</h3>
      {sessions.isPending ? <p role="status">Loading sessions…</p> :
        sessions.isError ? <p role="alert">{sessions.error.message}</p> :
        <>
          <ul className="divide-y divide-slate-200 rounded-lg border bg-white px-3">
            {sessions.data.items.map(s => <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <div>
                <p className="font-medium">{s.deviceLabel || s.authenticationMethod}</p>
                <p className="text-slate-600">{new Date(s.authenticatedAtUtc).toLocaleString()}</p>
              </div>
              {s.revokedAtUtc ? <span className="text-slate-500">Revoked</span> : (
                <Button variant="outline" size="xs" disabled={revokeSession.isPending} onClick={() => revokeSession.mutate(s.id)}>
                  Revoke
                </Button>
              )}
            </li>)}
          </ul>
          {!sessions.data.items.length && <p className="text-sm text-slate-600">No sessions recorded.</p>}
          {sessions.data.total > identityPageSize && <div className="flex items-center justify-between text-xs">
            <Button variant="outline" size="xs" disabled={sessionPage <= 1} onClick={() => setSessionPage(p => p - 1)}>Previous</Button>
            <span>Page {sessionPage}</span>
            <Button variant="outline" size="xs" disabled={sessionPage * identityPageSize >= sessions.data.total}
              onClick={() => setSessionPage(p => p + 1)}>Next</Button>
          </div>}
        </>}
    </div>}
  </section>
}

export default function UsersPage() {
  const canManage = usePermission("identity.users.manage")
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const users = useQuery({
    queryKey: ["identity", "users", page, identityPageSize, search],
    queryFn: ({ signal }) => getUsers(page, signal, search),
    retry: false,
  })

  const term = search.trim().toLowerCase()
  const rows = users.data?.items.filter(u =>
    [u.username, u.email ?? "", u.isActive ? "active" : "inactive"].some(v => v.toLowerCase().includes(term))
  ) ?? []
  const selectedUser = users.data?.items.find(u => u.id === selectedId) ?? null
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["identity", "users"] })

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1>Users</h1>
      {canManage && <Button variant={showCreate ? "outline" : "default"} onClick={() => setShowCreate(v => !v)}>
        {showCreate ? "Hide create form" : "New user"}
      </Button>}
    </div>

    {canManage && showCreate && <CreateUserPanel onCreated={() => { setShowCreate(false); refresh() }}/>}

    {selectedUser && <UserDetailPanel key={selectedUser.id + selectedUser.rowVersion}
      user={selectedUser} onChanged={refresh} onClose={() => setSelectedId(null)}/>}

    {users.isPending ? <p role="status">Loading users…</p> :
      users.isError ? <div className="space-y-3">
        <p role="alert">{users.error.message}</p>
        <Button onClick={() => users.refetch()} disabled={users.isFetching}>Retry</Button>
      </div> :
      <>
        <div className="relative">
          <Search size={17} className="absolute left-3 top-3 text-slate-500" aria-hidden/>
          <Input className="h-10 pl-10" type="search" aria-label="Search users" placeholder="Search this page"
            value={search} onChange={e => setSearch(e.target.value)}/>
        </div>
        <ul className="divide-y divide-slate-200">
          {rows.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-4">
            <div>
              <span className="font-medium">{item.username}</span>
              {item.email && <p className="text-sm text-slate-600">{item.email}</p>}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-slate-600">{item.isActive ? "Active" : "Inactive"}</span>
              {(canManage || item.roleIds.length > 0) && (
                <Button variant="outline" size="sm" onClick={() => setSelectedId(item.id)}>Manage</Button>
              )}
            </div>
          </li>)}
        </ul>
        {!rows.length && <p role="status">{term ? "No matching results." : "No records yet."}</p>}
        <nav aria-label="Users pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <Button variant="outline" disabled={page <= 1} onClick={() => { setSearch(""); setPage(p => p - 1) }}>Previous</Button>
          <span>Page {page} · {users.data.total} total</span>
          <Button variant="outline" disabled={page * identityPageSize >= users.data.total}
            onClick={() => { setSearch(""); setPage(p => p + 1) }}>Next</Button>
        </nav>
      </>}
  </div>
}
