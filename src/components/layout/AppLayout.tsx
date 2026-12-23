import { Suspense, type ReactNode } from "react"
import { useMutation } from "@tanstack/react-query"
import { NavLink } from "react-router-dom"
import { LogOut } from "lucide-react"
import { signedOut, store } from "@/app/store/store"
import { moduleRoutes } from "@/app/config/modules"
import { Button } from "@/components/ui/button"
import { accounts } from "@/features/auth/api/accounts"
import { useAccount } from "@/features/auth/hooks/use-account"

export default function AppLayout({ children }: { children: ReactNode }) {
  const { data: account } = useAccount()
  const links = moduleRoutes.filter(route => account?.permissions.includes(route.permission))
  const logout = useMutation({
    mutationFn: accounts.logout,
    onSettled: (_, error) => {
      store.dispatch(signedOut(error ? "Signed out locally. Server revocation could not be confirmed." : "Signed out."))
    },
  })
  return <>
    <header className="bg-slate-950 text-white">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-3 p-5 text-sm [&_a:hover]:underline [&_a.active]:text-teal-300">
        <strong className="text-xl text-teal-300">HRIS</strong>
        {!account?.mustChangePassword && <NavLink to="/dashboard">Dashboard</NavLink>}
        <NavLink to="/account">Account</NavLink>
        {!account?.mustChangePassword && links.map(route =>
          <NavLink key={route.path} to={route.path}>{route.label}</NavLink>
        )}
        <Button className="ml-auto" disabled={logout.isPending} onClick={() => logout.mutate()}>
          <LogOut/>{logout.isPending ? "Signing out…" : "Sign out"}
        </Button>
      </nav>
    </header>
    <main className="mx-auto my-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
      <Suspense fallback={<p role="status">Loading page…</p>}>{children}</Suspense>
    </main>
  </>
}
