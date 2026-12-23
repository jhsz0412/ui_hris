import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Navigate, Route, Routes } from "react-router-dom"
import { moduleRoutes } from "@/app/config/modules"
import PermissionRoute from "@/app/router/PermissionRoute"
import ProtectedRoute from "@/app/router/ProtectedRoute"
import { signedOut, store, useAuth } from "@/app/store/store"
import DashboardPage from "@/features/dashboard/pages/DashboardPage"
import LoginPage from "@/features/auth/pages/LoginPage"
import AccountPage from "@/features/auth/pages/AccountPage"

export default function AppRouter() {
  const { session } = useAuth()
  const client = useQueryClient()
  useEffect(() => {
    if (!session) { client.clear(); return }
    const timer = setTimeout(() => store.dispatch(signedOut("Session expired. Sign in again.")),
      Date.parse(session.expiresUtc) - Date.now())
    return () => clearTimeout(timer)
  }, [session, client])
  return <Routes>
    <Route path="/login" element={session ? <Navigate replace to="/dashboard"/> : <LoginPage/>}/>
    <Route element={<ProtectedRoute/>}>
      <Route index element={<Navigate replace to="/dashboard"/>}/>
      <Route path="/dashboard" element={<DashboardPage/>}/>
      <Route path="/account" element={<AccountPage/>}/>
      {moduleRoutes.map(({ path, permission, page: Page }) =>
        <Route key={path} element={<PermissionRoute code={permission}/>}>
          <Route path={path} element={<Page/>}/>
        </Route>
      )}
    </Route>
    <Route path="*" element={<Navigate replace to="/"/>}/>
  </Routes>
}
