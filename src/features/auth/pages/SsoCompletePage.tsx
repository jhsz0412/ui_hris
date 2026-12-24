import { useEffect, useRef } from "react"
import { useMutation } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import { accounts } from "@/features/auth/api/accounts"
import { Button } from "@/components/ui/button"

export default function SsoCompletePage({ mode }: { mode: "login" | "link" }) {
  const navigate = useNavigate()
  const started = useRef(false)
  const complete = useMutation({
    mutationFn: () => mode === "login" ? accounts.completeSso() : accounts.completeSsoLink(),
    onSuccess: () => { void navigate(mode === "login" ? "/dashboard" : "/account", { replace: true }) },
  })

  useEffect(() => {
    if (started.current) return
    started.current = true
    complete.mutate()
  }, [complete])

  return <main className="mx-auto mt-16 max-w-md space-y-4 rounded-2xl border bg-white p-8 shadow-sm">
    <h1>{mode === "login" ? "Completing single sign-on" : "Linking external account"}</h1>
    {complete.isPending && <p role="status">Verifying external authentication…</p>}
    {complete.isError && <>
      <p role="alert">{complete.error.message}</p>
      <div className="flex gap-3">
        <Button onClick={() => complete.mutate()}>Retry</Button>
        <Link className="self-center text-sm text-primary underline" to={mode === "login" ? "/login" : "/account"}>
          {mode === "login" ? "Back to sign in" : "Back to account"}
        </Link>
      </div>
    </>}
  </main>
}
