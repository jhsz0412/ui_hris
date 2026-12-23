import { useMutation } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRight, LockKeyhole } from "lucide-react"
import { useForm } from "react-hook-form"
import { loginSchema } from "@/features/auth/schemas/login-schema"
import { signedIn, store, useAuth } from "@/app/store/store"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { accounts } from "@/features/auth/api/accounts"
import { PasswordField } from "@/features/auth/components/PasswordField"

export default function LoginPage() {
  const { notice } = useAuth()
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) })
  const login = useMutation({
    mutationFn: accounts.login,
    onSuccess: ({ accessToken, expiresUtc }) => { store.dispatch(signedIn({ accessToken, expiresUtc })) },
  })
  const error = errors.username?.message || errors.password?.message || login.error?.message
  return <main className="grid min-h-dvh lg:grid-cols-[44%_1fr]">
    <aside className="brand relative flex flex-col justify-between overflow-hidden p-8 lg:p-16">
      <div className="flex items-center gap-3 text-2xl font-semibold tracking-tight"><span className="mark"/>HRIS</div>
      <div className="relative z-10 mt-8 lg:mb-10">
        <p className="mb-4 text-xs font-semibold tracking-[.24em] text-teal-200">STAFF PORTAL</p>
        <p className="max-w-md text-3xl font-medium leading-tight tracking-tight lg:text-6xl">Human Resource Information System</p>
      </div>
    </aside>
    <section className="flex items-center justify-center bg-white px-7 py-12">
      <form onSubmit={handleSubmit(values => login.mutate(values))} className="w-full max-w-sm space-y-5">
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
        <p className="flex items-center justify-center gap-2 text-sm text-slate-500"><LockKeyhole size={14}/> Authorized personnel only</p>
      </form>
    </section>
  </main>
}
