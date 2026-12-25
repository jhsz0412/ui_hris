import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { signedOut, store, type Challenge } from "@/app/store/store"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { accounts } from "@/features/auth/api/accounts"
import { endSession } from "@/features/auth/api/session"
import { Card } from "@/components/ui/card"

function CodeForm({ submit, pending, error, enrolling = false }: {
  submit: (code: string) => void
  pending: boolean
  error: Error | null
  enrolling?: boolean
}) {
  const { register, handleSubmit } = useForm<{ code: string }>()
  return <form className="space-y-4" onSubmit={handleSubmit(({ code }) => submit(code.trim()))}>
    <FormField label={enrolling ? "Authenticator code" : "Authenticator or recovery code"} htmlFor="code">
      <Input id="code" autoComplete="one-time-code" required pattern=".*\S.*" {...register("code")}/>
    </FormField>
    {error && <Alert variant="destructive">{error.message}</Alert>}
    <Button disabled={pending} type="submit">{pending ? "Verifying…" : enrolling ? "Confirm setup" : "Verify code"}</Button>
  </form>
}

function RecoveryCodesView({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return <section className="space-y-4">
    <h2 className="text-xl font-semibold text-foreground">Save your recovery codes</h2>
    <p className="text-muted-foreground">Store these single-use codes somewhere safe. You won’t see them again.</p>
    <ul className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted p-4 font-mono">
      {codes.map(code => <li className="break-all" key={code}>{code}</li>)}
    </ul>
    <Button onClick={onDone}>I saved my codes</Button>
  </section>
}

export function Enrollment({ challengeToken }: { challengeToken?: string }) {
  const setup = useMutation({ mutationFn: () => accounts.startEnrollment(challengeToken) })
  const confirm = useMutation({ mutationFn: (code: string) => accounts.confirmEnrollment({ challengeToken, code }) })
  const regenerate = useMutation({ mutationFn: accounts.regenerateRecoveryCodes })
  const remove = useMutation({
    mutationFn: accounts.removeMfa,
    onSuccess: () => endSession("Authenticator removed. Sign in again."),
  })
  const [confirmRemove, setConfirmRemove] = useState(false)

  if (confirm.data) {
    return <RecoveryCodesView
      codes={confirm.data.recoveryCodes}
      onDone={() => endSession("Authenticator enabled. Sign in again.")}/>
  }

  if (regenerate.data) {
    return <RecoveryCodesView
      codes={regenerate.data.recoveryCodes}
      onDone={() => endSession("Recovery codes regenerated. Sign in again.")}/>
  }

  return <section className="space-y-4">
    <h2 className="text-xl font-semibold text-foreground">Set up an authenticator</h2>
    {!setup.data ? <>
      <p className="text-muted-foreground">Use an authenticator app to generate a code each time you sign in.</p>
      {setup.error && <Alert variant="destructive">{setup.error.message}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setup.mutate()} disabled={setup.isPending}>Start setup</Button>
        {!challengeToken && <>
          <Button variant="outline" onClick={() => regenerate.mutate()} disabled={regenerate.isPending}>
            {regenerate.isPending ? "Generating…" : "Regenerate recovery codes"}
          </Button>
          {!confirmRemove ? (
            <Button variant="destructive" onClick={() => setConfirmRemove(true)}>Remove authenticator</Button>
          ) : (
            <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
              {remove.isPending ? "Removing…" : "Confirm remove MFA"}
            </Button>
          )}
        </>}
      </div>
      {regenerate.error && <Alert variant="destructive">{regenerate.error.message}</Alert>}
      {remove.error && <Alert variant="destructive">{remove.error.message}</Alert>}
    </> : <>
      <p className="text-muted-foreground">Enter this setup key in your authenticator app, then type the code it generates.</p>
      <code className="block break-all rounded-lg border border-border bg-muted p-3">{setup.data.secret}</code>
      {setup.data.authenticatorUri.startsWith("otpauth://totp/") &&
        <a className="block text-primary underline" href={setup.data.authenticatorUri}>Open authenticator app</a>}
      <CodeForm enrolling submit={confirm.mutate} pending={confirm.isPending} error={confirm.error}/>
    </>}
  </section>
}

export function MfaChallenge({ challenge }: { challenge: Challenge }) {
  const verify = useMutation({ mutationFn: (code: string) => accounts.verifyMfa({ challengeToken: challenge.challengeToken, code }) })
  return <div className="w-full max-w-sm space-y-5">
    <h1 className="text-2xl font-semibold text-foreground">Two-step verification</h1>
    {challenge.requiresEnrollment ? <Card className="p-6"><Enrollment challengeToken={challenge.challengeToken}/></Card> :
      <Card className="p-6"><CodeForm submit={verify.mutate} pending={verify.isPending} error={verify.error}/></Card>}
    <Button variant="link" disabled={verify.isPending} onClick={() => store.dispatch(signedOut(""))}>Back to sign in</Button>
  </div>
}
