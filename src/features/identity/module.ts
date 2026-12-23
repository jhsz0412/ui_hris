import type { FeatureModule } from "@/types/module"
import { lazy } from "react"
import { Users, ShieldCheck, KeyRound } from "lucide-react"

export default {
  name: "Identity",
  routes: [
    {
      path: "/users",
      permission: "users.read",
      label: "Users",
      title: "User directory",
      detail: "View users and account status.",
      icon: Users,
      page: lazy(() => import("@/features/identity/users/pages/UsersPage")),
    },
    {
      path: "/identity/roles",
      permission: "roles.read",
      label: "Roles",
      title: "Roles",
      detail: "Review roles and assigned permission counts.",
      icon: ShieldCheck,
      page: lazy(() => import("@/features/identity/roles/pages/RolesPage")),
    },
    {
      path: "/identity/permissions",
      permission: "permissions.read",
      label: "Permissions",
      title: "Permissions",
      detail: "Browse available permission codes.",
      icon: KeyRound,
      page: lazy(() => import("@/features/identity/permissions/pages/PermissionsPage")),
    },
  ],
} satisfies FeatureModule
