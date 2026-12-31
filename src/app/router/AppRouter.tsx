import { LoadingState } from "@/components/ui/loading-state"
import { lazy, Suspense, useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Navigate, Route, Routes, useLocation } from "react-router-dom"
import { moduleRoutes } from "@/app/config/modules"
import PermissionRoute from "@/app/router/PermissionRoute"
import ProtectedRoute from "@/app/router/ProtectedRoute"
import { store, useAuth } from "@/app/store/store"
import { refreshSession } from "@/features/auth/api/session"
import DashboardPage from "@/features/dashboard/pages/DashboardPage"
import LoginPage from "@/features/auth/pages/LoginPage"

const AccountPage = lazy(() => import("@/features/auth/pages/AccountPage"))
const RecoveryPage = lazy(() => import("@/features/auth/pages/RecoveryPage"))
const SsoCompletePage = lazy(() => import("@/features/auth/pages/SsoCompletePage"))
const EmployeeProfilePage = lazy(() => import("@/features/organization/employees/pages/EmployeeProfilePage"))
const EmployeeSelfServicePage = lazy(() => import("@/features/organization/employees/pages/EmployeeSelfServicePage"))
const CareersRouter = lazy(() => import("@/features/recruitment/CareersRouter"))

const recoveryRoutes = ["forgot-password", "reset-password", "verify-email", "accept-invitation"] as const

export default function AppRouter() {
  const { session, challenge } = useAuth()
  const { pathname } = useLocation()
  const [restoring, setRestoring] = useState(() =>
    !session && !challenge && pathname !== "/sso/complete" && !/^\/careers(?:\/|$)/i.test(pathname) && !recoveryRoutes.some(route => pathname === "/" + route))
  const client = useQueryClient()
  useEffect(() => {
    if (restoring) void refreshSession().finally(() => setRestoring(false))
  }, [restoring])
  useEffect(() => {
    if (!session) { client.clear(); return }
    const remaining = Date.parse(session.expiresUtc) - Date.now()
    const renew = () => {
      if (store.getState().session === session) void refreshSession("Session expired. Sign in again.")
    }
    // Renew before expiry, and check again when a suspended tab wakes.
    const timer = setTimeout(renew, remaining > 30000 ? remaining - 15000 : Math.max(0, remaining))
    const check = () => { if (Date.parse(session.expiresUtc) <= Date.now()) renew() }
    document.addEventListener("visibilitychange", check)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", check)
    }
  }, [session, client])
  if (restoring) return <LoadingState>Checking session…</LoadingState>
  return <Routes>
    <Route path="/careers/*" element={<Suspense fallback={<LoadingState>Loading careers…</LoadingState>}><CareersRouter /></Suspense>} />
    {recoveryRoutes.map(action => <Route key={action} path={"/" + action} element={
      <Suspense fallback={<LoadingState>Loading page…</LoadingState>}><RecoveryPage key={action} action={action}/></Suspense>
    }/>)}
    <Route path="/sso/complete" element={
      <Suspense fallback={<LoadingState>Loading page…</LoadingState>}><SsoCompletePage mode="login"/></Suspense>
    }/>
    <Route path="/login" element={session ? <Navigate replace to="/dashboard"/> : <LoginPage/>}/>
    <Route element={<ProtectedRoute/>}>
      <Route index element={<Navigate replace to="/dashboard"/>}/>
      <Route path="/dashboard" element={<DashboardPage/>}/>
      <Route path="/account" element={<AccountPage/>}/>
      <Route path="/sso/link/complete" element={<SsoCompletePage mode="link"/>}/>
      {moduleRoutes.map(({ path, permission, page: Page }) =>
        <Route key={path} element={<PermissionRoute code={permission}/>}>
          <Route path={path} element={<Page/>}/>
        </Route>
      )}
      <Route element={<PermissionRoute code="employees.read"/>}>
        <Route path="/organization/employees/:employeeId" element={<EmployeeProfilePage/>}/>
      </Route>
      <Route element={<PermissionRoute code="employees.documents.self.read"/>}>
        <Route path="/organization/me" element={<EmployeeSelfServicePage/>}/>
      </Route>
    </Route>
    <Route path="*" element={<Navigate replace to="/"/>}/>
  </Routes>
}
