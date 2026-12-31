import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Badge } from "@/components/ui/badge"
import { changePasswordSchema } from "@/features/auth/schemas/change-password-schema"
import { endSession } from "@/features/auth/api/session"
import { Enrollment } from "@/features/auth/components/Mfa"
import { Alert } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { Section } from "@/components/ui/section"
import { accounts } from "@/features/auth/api/accounts"
import { PasswordField } from "@/features/auth/components/PasswordField"
import { Link } from "react-router-dom"
import { useAccount, usePermission } from "@/features/auth/hooks/use-account"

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

  return <DirectorySurface title="Active sessions"
    summary={sessions.data ? `${sessions.data.total} ${sessions.data.total === 1 ? "session" : "sessions"} recorded` : "Review device activity and manage access."}
    toolbar={
      <Button variant="destructive" size="sm" disabled={logoutAll.isPending} onClick={() => logoutAll.mutate()}>
        {logoutAll.isPending ? "Signing out…" : "Sign out all devices"}
      </Button>
    }
    footer={sessions.data && !sessions.isError && <Pagination page={page} pageSize={sessionPageSize} total={sessions.data.total} onChange={setPage} />}>
    {logoutAll.error && <Alert variant="destructive" className="m-5">{logoutAll.error.message}</Alert>}
    {revoke.error && <Alert variant="destructive" className="m-5">{revoke.error.message}</Alert>}
    {sessions.isPending ? <LoadingState rows={3} className="p-5 sm:p-6">Loading sessions…</LoadingState> :
      sessions.isError ? <div className="space-y-3 p-5 sm:p-6">
        <Alert variant="destructive">{sessions.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => sessions.refetch()} disabled={sessions.isFetching}>Retry</Button>
      </div> :
      <>
        {sessions.data.items.length > 0 && <DirectoryRows rows={sessions.data.items} label="Recorded sessions" columns={[
          { key: "device", label: "Device", primary: true, cell: session => <div>
            <p className="font-semibold">{session.deviceLabel || session.authenticationMethod}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {session.deviceLabel && <span>{session.authenticationMethod}</span>}
              {session.mfaSatisfiedAtUtc && <Badge variant="muted">MFA</Badge>}
            </div>
          </div> },
          { key: "started", label: "Started", width: "11rem", cell: session =>
            <time dateTime={session.authenticatedAtUtc}>{new Date(session.authenticatedAtUtc).toLocaleString()}</time> },
          { key: "activity", label: "Last active", width: "11rem", cell: session =>
            <time dateTime={session.lastActivityAtUtc}>{new Date(session.lastActivityAtUtc).toLocaleString()}</time> },
          { key: "state", label: "State", width: "6rem", cell: session =>
            <DirectoryState active={!session.revokedAtUtc} inactiveLabel="Revoked"/> },
          { key: "actions", label: "Actions", actions: true, width: "6rem", cell: session => !session.revokedAtUtc &&
            <Button variant="outline" size="sm" disabled={revoke.isPending} onClick={() => revoke.mutate(session.id)}>
              Revoke
            </Button> },
        ]}/>}
        {!sessions.data.items.length && <p role="status" className="p-5 sm:p-6">No sessions recorded.</p>}
      </>}
  </DirectorySurface>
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
  const canReadSelfDocuments = usePermission("employees.documents.self.read")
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
    {canReadSelfDocuments && data?.employeeId && <Card id="employee-files">
      <CardHeader>
        <CardTitle>Employee documents</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Review your document requirements, submissions and verification results.
        </p>
        <Link className={buttonVariants({ variant: "outline" })} to="/organization/me">Open my documents</Link>
      </CardContent>
    </Card>}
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
