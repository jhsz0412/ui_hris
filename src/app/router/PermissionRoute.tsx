import { Outlet } from "react-router-dom"
import { usePermission } from "@/features/auth/hooks/use-account"

export default function PermissionRoute({ code }: { code: string }) {
  return usePermission(code) ? <Outlet/> : <p role="alert">You do not have access to this page.</p>
}
