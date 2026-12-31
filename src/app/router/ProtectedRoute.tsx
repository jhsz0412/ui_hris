import { Alert } from "@/components/ui/alert"
import { LoadingState } from "@/components/ui/loading-state"
import { Navigate, Outlet, useLocation } from "react-router-dom"
import { useAuth } from "@/app/store/store"
import { Button } from "@/components/ui/button"
import { useAccount } from "@/features/auth/hooks/use-account"
import AppLayout from "@/components/layout/AppLayout"
import { useCompanyGeneration, useCompanyId } from "@/services/company-context"

function AccountGate() {
  const companyId = useCompanyId()
  const account = useAccount()
  const { pathname } = useLocation()
  if (account.isPending) return <LoadingState>Loading account…</LoadingState>
  if (account.isError) return <>
    <p role="alert">{account.error.message}</p>
    <Button onClick={() => account.refetch()}>Retry</Button>
  </>
  if (account.data.mustChangePassword && pathname !== "/account") return <Navigate replace to="/account"/>
  if (!companyId && pathname !== "/account") return <Alert variant="info" role="status">Select an authorized company in the header to continue. If none are available, contact your administrator.</Alert>
  return <Outlet/>
}

export default function ProtectedRoute() {
  const { session } = useAuth()
  const generation = useCompanyGeneration()
  if (!session) return <Navigate replace to="/login"/>
  return <AppLayout key={generation}><AccountGate/></AppLayout>
}
