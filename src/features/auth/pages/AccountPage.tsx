import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { changePasswordSchema } from "@/features/auth/schemas/change-password-schema"
import { endSession } from "@/features/auth/api/session"
import { Enrollment } from "@/features/auth/components/Mfa"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { Section } from "@/components/ui/section"
import { accounts } from "@/features/auth/api/accounts"
import { PasswordField } from "@/features/auth/components/PasswordField"
import { useAccount } from "@/features/auth/hooks/use-account"

const sessionPageSize = 25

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

  return <section className="space-y-4 border-t border-border pt-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-semibold text-foreground">Active sessions</h2>
      <Button variant="destructive" size="sm" disabled={logoutAll.isPending} onClick={() => logoutAll.mutate()}>
        {logoutAll.isPending ? "Signing out…" : "Sign out all devices"}
      </Button>
    </div>
    {logoutAll.error && <Alert variant="destructive">{logoutAll.error.message}</Alert>}
    {revoke.error && <Alert variant="destructive">{revoke.error.message}</Alert>}
    {sessions.isPending ? <p role="status">Loading sessions…</p> :
      sessions.isError ? <div className="space-y-3">
        <Alert variant="destructive">{sessions.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => sessions.refetch()} disabled={sessions.isFetching}>Retry</Button>
      </div> :
      <>
        {sessions.data.items.length > 0 && <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {sessions.data.items.map(s => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div className="min-w-0">
              <p className="font-medium text-foreground">{s.deviceLabel || s.authenticationMethod}{s.mfaSatisfiedAtUtc ? " · MFA" : ""}</p>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Started {new Date(s.authenticatedAtUtc).toLocaleString()} · Last active {new Date(s.lastActivityAtUtc).toLocaleString()}
              </p>
            </div>
            {s.revokedAtUtc ? <span className="text-muted-foreground">Revoked</span> :
              <Button variant="outline" size="sm" disabled={revoke.isPending} onClick={() => revoke.mutate(s.id)}>
                Revoke
              </Button>}
          </li>)}
        </ul>}
        {!sessions.data.items.length && <p role="status">No sessions recorded.</p>}
        <Pagination page={page} pageSize={sessionPageSize} total={sessions.data.total} onChange={setPage} />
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

  return <section className="space-y-5 border-t border-border pt-6">
    <h2 className="text-xl font-semibold text-foreground">Verification &amp; external sign-in</h2>
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" disabled={resend.isPending} onClick={() => resend.mutate()}>
          {resend.isPending ? "Sending…" : "Resend verification email"}
        </Button>
        {resend.error && <Alert variant="destructive" className="py-2">{resend.error.message}</Alert>}
      </div>
      {resend.isSuccess && <Alert variant="success" role="status">Verification link sent if eligible.</Alert>}
    </div>
    <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); if (provider.trim()) linkSso.mutate() }}>
      <FormField label="Link SSO provider key" htmlFor="sso-link-provider" className="min-w-48 flex-1">
        <Input id="sso-link-provider" placeholder="e.g. entra" value={provider} onChange={e => setProvider(e.target.value)}/>
      </FormField>
      <Button variant="outline" type="submit" disabled={linkSso.isPending || !provider.trim()}>
        {linkSso.isPending ? "Redirecting…" : "Link external account"}
      </Button>
    </form>
    {linkSso.error && <Alert variant="destructive">{linkSso.error.message}</Alert>}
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
  return <div className="space-y-6">
    <PageHeader
      title="My account"
      description={data ? `${data.username} · ${data.roles.join(", ") || "No roles assigned"}` : undefined}
    />
    {data?.mustChangePassword && <Alert variant="warning" role="status">Change your password to unlock application access.</Alert>}
    <Card>
      <CardHeader>
        <CardTitle>Change password</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="space-y-5" onSubmit={handleSubmit(({ currentPassword, newPassword }) => change.mutate({ currentPassword, newPassword }))}>
          <PasswordField label="Current password" autoComplete="current-password" {...register("currentPassword")} />
          <PasswordField label="New password" autoComplete="new-password" {...register("newPassword")} />
          <PasswordField label="Confirm new password" autoComplete="new-password" {...register("confirm")} />
          <p className="text-sm text-muted-foreground">Use 12 to 128 characters. Saving signs you out on all devices.</p>
          {error && <Alert variant="destructive">{error}</Alert>}
          <Button type="submit" disabled={change.isPending}>{change.isPending ? "Saving…" : "Save password"}</Button>
        </form>
      </CardContent>
    </Card>
    {!data?.mustChangePassword && <>
      <Section title="Authenticator" description="Set up two-step verification for your account.">
        <Enrollment/>
      </Section>
      <SecurityActionsSection/>
      <SessionsSection/>
    </>}
  </div>
}
