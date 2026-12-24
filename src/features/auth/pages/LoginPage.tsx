import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRight, LockKeyhole } from "lucide-react"
import { useForm } from "react-hook-form"
import { loginSchema } from "@/features/auth/schemas/login-schema"
import { Link } from "react-router-dom"
import { useAuth } from "@/app/store/store"
import { MfaChallenge } from "@/features/auth/components/Mfa"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { accounts } from "@/features/auth/api/accounts"
import { PasswordField } from "@/features/auth/components/PasswordField"

export default function LoginPage() {
  const { challenge } = useAuth()
  return <main className="grid min-h-dvh lg:grid-cols-[44%_1fr]">
    <aside className="brand relative flex flex-col justify-between overflow-hidden p-8 lg:p-16">
      <div className="flex items-center gap-3 text-2xl font-semibold tracking-tight"><span className="mark"/>HRIS</div>
      <div className="relative z-10 mt-8 lg:mb-10">
        <p className="mb-4 text-xs font-semibold tracking-[.24em] text-teal-200">STAFF PORTAL</p>
        <p className="max-w-md text-3xl font-medium leading-tight tracking-tight lg:text-6xl">Human Resource Information System</p>
      </div>
    </aside>
    <section className="flex items-center justify-center bg-white px-7 py-12">
      {challenge ? <MfaChallenge challenge={challenge}/> : <LoginForm/>}
    </section>
  </main>
}

function LoginForm() {
  const { notice } = useAuth()
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) })
  const login = useMutation({ mutationFn: accounts.login })
  const [ssoProvider, setSsoProvider] = useState("")
  const [showSso, setShowSso] = useState(false)
  const sso = useMutation({
    mutationFn: () => accounts.startSso(ssoProvider.trim()),
    onSuccess: ({ url }) => { window.location.assign(url) },
  })
  const error = errors.username?.message || errors.password?.message || login.error?.message || sso.error?.message
  return <div className="w-full max-w-sm space-y-5">
    <form onSubmit={handleSubmit(values => login.mutate(values))} className="space-y-5">
      <div className="mb-8">
        <h1>Sign in</h1>
        <p className="mt-2 text-slate-500">Enter your work account details to continue.</p>
      </div>
      {notice && <p role="status">{notice}</p>}
      <div><label htmlFor="username">Username</label>
        <Input id="username" className="h-11" autoComplete="username" {...register("username")} /></div>
      <PasswordField label="Password" autoComplete="current-password" {...register("password")} />
      {error && <p role="alert">{error}</p>}
      <Button className="h-11 w-full" type="submit" disabled={login.isPending}>
        {login.isPending ? "Signing in…" : "Sign in"} <ArrowRight/>
      </Button>
      <Link className="block text-center text-sm text-primary underline" to="/forgot-password">Forgot password?</Link>
    </form>
    <div className="border-t pt-4 text-center">
      {!showSso ? (
        <Button variant="link" type="button" onClick={() => setShowSso(true)}>Sign in with SSO</Button>
      ) : (
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (ssoProvider.trim()) sso.mutate() }}>
          <Input aria-label="SSO provider key" placeholder="Provider key" value={ssoProvider} onChange={e => setSsoProvider(e.target.value)}/>
          <Button variant="outline" type="submit" disabled={sso.isPending || !ssoProvider.trim()}>
            {sso.isPending ? "…" : "Continue"}
          </Button>
        </form>
      )}
    </div>
    <p className="flex items-center justify-center gap-2 text-sm text-slate-500"><LockKeyhole size={14}/> Authorized personnel only</p>
  </div>
}
