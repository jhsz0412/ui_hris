import { useEffect, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { z } from "zod"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { accounts } from "@/features/auth/api/accounts"
import { PasswordField } from "@/features/auth/components/PasswordField"
import { newPasswordSchema } from "@/features/auth/schemas/change-password-schema"

const titles = {
  "forgot-password": "Forgot password",
  "verify-email": "Verify email",
  "reset-password": "Reset password",
  "accept-invitation": "Accept invitation",
}
const emailSchema = z.object({ email: z.string().trim().pipe(z.email("Enter a valid email address.")) })

function ForgotPassword() {
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(emailSchema) })
  const send = useMutation({ mutationFn: accounts.forgotPassword })
  const error = errors.email?.message || send.error?.message
  if (send.isSuccess) return <p role="status">If this email is registered, check your inbox for a reset link.</p>
  return <form noValidate className="space-y-5" onSubmit={handleSubmit(({ email }) => send.mutate(email))}>
    <FormField label="Work email" htmlFor="email">
      <Input id="email" type="email" autoComplete="email" {...register("email")}/>
    </FormField>
    {error && <Alert variant="destructive">{error}</Alert>}
    <Button type="submit" disabled={send.isPending}>Send reset link</Button>
  </form>
}

function VerifyEmail({ token }: { token: string }) {
  const verify = useMutation({ mutationFn: () => accounts.verifyEmail(token) })
  if (verify.isSuccess) return <p role="status">Email verified. You can now sign in.</p>
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">Confirm that this email address belongs to you.</p>
    {verify.error && <Alert variant="destructive">{verify.error.message}</Alert>}
    <Button disabled={verify.isPending} onClick={() => verify.mutate()}>Verify email</Button>
  </div>
}

function SetPassword({ action, token }: { action: "reset-password" | "accept-invitation"; token: string }) {
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(newPasswordSchema) })
  const save = useMutation({ mutationFn: (password: string) => accounts.setPassword(action, token, password) })
  const error = errors.newPassword?.message || errors.confirm?.message || save.error?.message
  if (save.isSuccess) return <p role="status">Password saved. Sign in with your new password.</p>
  return <form className="space-y-5" onSubmit={handleSubmit(({ newPassword }) => save.mutate(newPassword))}>
    <p className="text-sm text-muted-foreground">Use 12 to 128 characters.</p>
    <PasswordField label="New password" autoComplete="new-password" {...register("newPassword")}/>
    <PasswordField label="Confirm new password" autoComplete="new-password" {...register("confirm")}/>
    {error && <Alert variant="destructive">{error}</Alert>}
    <Button disabled={save.isPending} type="submit">{titles[action]}</Button>
  </form>
}

export default function RecoveryPage({ action }: { action: keyof typeof titles }) {
  const { hash, pathname } = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get("token"))
  useEffect(() => {
    if (hash) void navigate(pathname, { replace: true })
  }, [hash, pathname, navigate])

  return <main className="mx-auto mt-16 max-w-md px-4">
    <Card className="space-y-5 p-6 sm:p-8">
      <h1 className="text-2xl font-semibold text-foreground">{titles[action]}</h1>
      {action === "forgot-password" ? <ForgotPassword/> :
        !token ? <Alert variant="destructive">This link is missing its token. Open the original link from your email.</Alert> :
        action === "verify-email" ? <VerifyEmail token={token}/> : <SetPassword action={action} token={token}/>}
      <Link className="block text-sm text-primary underline" to="/login">Back to sign in</Link>
    </Card>
  </main>
}
