import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { changePasswordSchema } from "@/features/auth/schemas/change-password-schema"
import { endSession } from "@/features/auth/api/session"
import { Enrollment } from "@/features/auth/components/Mfa"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { accounts } from "@/features/auth/api/accounts"
import { PasswordField } from "@/features/auth/components/PasswordField"
import { useAccount } from "@/features/auth/hooks/use-account"

function SessionsSection() {
  const [page, setPage] = useState(1)
  const queryClient = useQueryClient()
  const sessions = useQuery({
    queryKey: ["identity", "my-sessions", page],
    queryFn: ({ signal }) => accounts.getSessions(page, signal),
    retry: false,
  })
  const revoke = useMutation({
    mutationFn: accounts.revokeSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["identity", "my-sessions"] }),
  })
  const logoutAll = useMutation({
    mutationFn: accounts.logoutAll,
    onSuccess: () => endSession("Signed out from all devices."),
  })

  return <section className="mt-8 space-y-4 border-t pt-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-semibold">Active sessions</h2>
      <Button variant="destructive" size="sm" disabled={logoutAll.isPending} onClick={() => logoutAll.mutate()}>
        {logoutAll.isPending ? "Signing out…" : "Sign out all devices"}
      </Button>
    </div>
    {logoutAll.error && <p role="alert">{logoutAll.error.message}</p>}
    {revoke.error && <p role="alert">{revoke.error.message}</p>}
    {sessions.isPending ? <p role="status">Loading sessions…</p> :
      sessions.isError ? <p role="alert">{sessions.error.message}</p> :
      <>
        <ul className="divide-y divide-slate-200">
          {sessions.data.items.map(s => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div>
              <p className="font-medium">{s.deviceLabel || s.authenticationMethod}{s.mfaSatisfiedAtUtc ? " · MFA" : ""}</p>
              <p className="text-slate-600">
                Started {new Date(s.authenticatedAtUtc).toLocaleString()} · Last active {new Date(s.lastActivityAtUtc).toLocaleString()}
              </p>
            </div>
            {s.revokedAtUtc ? <span className="text-slate-500">Revoked</span> :
              <Button variant="outline" size="sm" disabled={revoke.isPending} onClick={() => revoke.mutate(s.id)}>
                Revoke
              </Button>}
          </li>)}
        </ul>
        {!sessions.data.items.length && <p role="status">No sessions recorded.</p>}
        <div className="flex items-center justify-between text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span>Page {page} · {sessions.data.total} total</span>
          <Button variant="outline" size="sm" disabled={page * 25 >= sessions.data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      </>}
  </section>
}

function SecurityActionsSection() {
  const [provider, setProvider] = useState("")
  const resend = useMutation({ mutationFn: accounts.resendVerification })
  const linkSso = useMutation({
    mutationFn: () => accounts.startSsoLink(provider.trim()),
    onSuccess: ({ url }) => { window.location.assign(url) },
  })

  return <section className="mt-8 space-y-5 border-t pt-6">
    <h2 className="text-xl font-semibold">Verification &amp; external sign-in</h2>
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="outline" disabled={resend.isPending} onClick={() => resend.mutate()}>
        {resend.isPending ? "Sending…" : "Resend verification email"}
      </Button>
      {resend.isSuccess && <span role="status" className="text-sm text-teal-700">Verification link sent if eligible.</span>}
      {resend.error && <span role="alert" className="text-sm">{resend.error.message}</span>}
    </div>
    <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); if (provider.trim()) linkSso.mutate() }}>
      <div className="min-w-48 flex-1">
        <label htmlFor="sso-link-provider" className="text-sm">Link SSO provider key</label>
        <Input id="sso-link-provider" placeholder="e.g. entra" value={provider} onChange={e => setProvider(e.target.value)}/>
      </div>
      <Button variant="outline" type="submit" disabled={linkSso.isPending || !provider.trim()}>
        {linkSso.isPending ? "Redirecting…" : "Link external account"}
      </Button>
    </form>
    {linkSso.error && <p role="alert">{linkSso.error.message}</p>}
  </section>
}

export default function AccountPage() {
  const { data } = useAccount()
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(changePasswordSchema) })
  const change = useMutation({
    mutationFn: accounts.changePassword,
    onSuccess: () => { endSession("Password changed. Sign in with your new password.") },
  })
  const error = errors.currentPassword?.message || errors.newPassword?.message || errors.confirm?.message || change.error?.message
  return <>
    <h1>My account</h1>
    <p className="mt-2 mb-7 text-slate-600">{data?.username} · {data?.roles.join(", ") || "No roles assigned"}</p>
    {data?.mustChangePassword && <p role="status">Change your password to unlock application access.</p>}
    <form className="space-y-5" onSubmit={handleSubmit(({ currentPassword, newPassword }) => change.mutate({currentPassword, newPassword}))}>
      <h2 className="text-xl font-semibold">Change password</h2>
      <PasswordField label="Current password" autoComplete="current-password" {...register("currentPassword")} />
      <PasswordField label="New password" autoComplete="new-password" {...register("newPassword")} />
      <PasswordField label="Confirm new password" autoComplete="new-password" {...register("confirm")} />
      <p className="text-sm text-slate-600">Use 12 to 128 characters. Saving signs you out on all devices.</p>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={change.isPending}>{change.isPending ? "Saving…" : "Save password"}</Button>
    </form>
    {!data?.mustChangePassword && <>
      <div className="mt-8 border-t pt-6"><Enrollment/></div>
      <SecurityActionsSection/>
      <SessionsSection/>
    </>}
  </>
}
