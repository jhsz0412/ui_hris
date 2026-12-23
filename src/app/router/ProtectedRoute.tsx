import { Navigate, Outlet, useLocation } from "react-router-dom"
import { useAuth } from "@/app/store/store"
import { Button } from "@/components/ui/button"
import { useAccount } from "@/features/auth/hooks/use-account"
import AppLayout from "@/components/layout/AppLayout"

function AccountGate() {
  const account = useAccount()
  const { pathname } = useLocation()
  if (account.isPending) return <p role="status">Loading account…</p>
  if (account.isError) return <>
    <p role="alert">{account.error.message}</p>
    <Button onClick={() => account.refetch()}>Retry</Button>
  </>
  if (account.data.mustChangePassword && pathname !== "/account") return <Navigate replace to="/account"/>
  return <Outlet/>
}

export default function ProtectedRoute() {
  const { session } = useAuth()
  if (!session) return <Navigate replace to="/login"/>
  return <AppLayout><AccountGate/></AppLayout>
}
