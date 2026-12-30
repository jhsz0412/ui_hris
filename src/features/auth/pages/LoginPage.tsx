import { useEffect, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRight, LockKeyhole } from "lucide-react"
import { useForm } from "react-hook-form"
import { loginSchema } from "@/features/auth/schemas/login-schema"
import { Link } from "react-router-dom"
import { useAuth } from "@/app/store/store"
import { MfaChallenge } from "@/features/auth/components/Mfa"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { accounts } from "@/features/auth/api/accounts"
import { PasswordField } from "@/features/auth/components/PasswordField"
import { cn } from "@/lib/utils"

const logoSeenKey = "hris.login.logoSeen"
function isFirstLogoVisit() {
  try { return window.localStorage.getItem(logoSeenKey) !== "true" } catch { return true }
}

export default function LoginPage() {
  const { challenge } = useAuth()
  const [animateLogo] = useState(isFirstLogoVisit)
  useEffect(() => {
    if (!animateLogo) return
    try { window.localStorage.setItem(logoSeenKey, "true") } catch { /* Animation may replay next visit. */ }
  }, [animateLogo])
  return <main className="grid min-h-dvh lg:grid-cols-[44%_1fr]">
    <aside className="brand relative flex flex-col justify-end overflow-hidden p-8 lg:p-16">
      <div className="relative z-10 mb-8 lg:mb-10">
        <p className="mb-4 text-xs font-semibold tracking-[.24em] text-brand-secondary">STAFF PORTAL</p>
        <p className="max-w-md text-3xl font-medium leading-tight tracking-tight lg:text-6xl">Human Resource Information System</p>
      </div>
    </aside>
    <section className="flex flex-col items-center justify-center gap-6 bg-card px-7 py-10">
      <span className={cn("inline-flex items-center rounded-2xl bg-white px-5 py-4 shadow-lg", animateLogo && "animate-logo-fade")}>
        <img src="/AgapayLogo.png" alt="AgapayHR" className="h-16 w-auto object-contain" />
      </span>
      <div className="flex w-full justify-center">
        {challenge ? <MfaChallenge challenge={challenge}/> : <LoginForm/>}
      </div>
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
        <h1 className="text-2xl font-semibold text-foreground">Sign in</h1>
        <p className="mt-2 text-muted-foreground">Enter your work account details to continue.</p>
      </div>
      {notice && <p role="status">{notice}</p>}
      <FormField label="Username" htmlFor="username">
        <Input id="username" className="h-11" autoComplete="username" {...register("username")} />
      </FormField>
      <PasswordField label="Password" autoComplete="current-password" {...register("password")} />
      {error && <Alert variant="destructive">{error}</Alert>}
      <Button className="h-11 w-full" type="submit" disabled={login.isPending}>
        {login.isPending ? "Signing in…" : "Sign in"} <ArrowRight aria-hidden="true"/>
      </Button>
      <Link className="block text-center text-sm text-primary underline" to="/forgot-password">Forgot password?</Link>
    </form>
    <div className="border-t border-border pt-4 text-center">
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
    <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><LockKeyhole size={14} aria-hidden="true"/> Authorized personnel only</p>
  </div>
}
