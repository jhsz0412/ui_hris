import { LoadingState } from "@/components/ui/loading-state"
import { useEffect, useRef } from "react"
import { useMutation } from "@tanstack/react-query"
import { Link, useNavigate } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { accounts } from "@/features/auth/api/accounts"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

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

  return <main className="mx-auto mt-16 max-w-md px-4">
    <Card className="space-y-4 p-6 sm:p-8">
      <h1 className="text-xl font-semibold text-foreground">{mode === "login" ? "Completing single sign-on" : "Linking external account"}</h1>
      {complete.isPending && <LoadingState className="p-0">Verifying external authentication…</LoadingState>}
      {complete.isError && <>
        <Alert variant="destructive">{complete.error.message}</Alert>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => complete.mutate()}>Retry</Button>
          <Link className="self-center text-sm text-primary underline" to={mode === "login" ? "/login" : "/account"}>
            {mode === "login" ? "Back to sign in" : "Back to account"}
          </Link>
        </div>
      </>}
    </Card>
  </main>
}
