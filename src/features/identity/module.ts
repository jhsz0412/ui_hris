import type { FeatureModule } from "@/types/module"
import { lazy } from "react"
import { Users, ShieldCheck, KeyRound, Bot, ScrollText } from "lucide-react"

export default {
  name: "Identity",
  routes: [
    {
      path: "/users",
      permission: "identity.users.read",
      label: "Users",
      title: "User directory",
      detail: "Manage user accounts, status, role scopes, and sessions.",
      icon: Users,
      page: lazy(() => import("@/features/identity/users/pages/UsersPage")),
    },
    {
      path: "/identity/roles",
      permission: "identity.roles.read",
      label: "Roles",
      title: "Roles",
      detail: "Create roles and configure assigned permissions.",
      icon: ShieldCheck,
      page: lazy(() => import("@/features/identity/roles/pages/RolesPage")),
    },
    {
      path: "/identity/permissions",
      permission: "identity.permissions.read",
      label: "Permissions",
      title: "Permissions",
      detail: "Create and manage permission codes and module metadata.",
      icon: KeyRound,
      page: lazy(() => import("@/features/identity/permissions/pages/PermissionsPage")),
    },
    {
      path: "/identity/service-accounts",
      permission: "identity.services.manage",
      label: "Service accounts",
      title: "Service accounts",
      detail: "Manage integration credentials and scoped permissions.",
      icon: Bot,
      page: lazy(() => import("@/features/identity/service-accounts/pages/ServiceAccountsPage")),
    },
    {
      path: "/identity/audit",
      permission: "identity.audit.read",
      label: "Audit log",
      title: "Identity audit log",
      detail: "Inspect authentication and administration events.",
      icon: ScrollText,
      page: lazy(() => import("@/features/identity/audit/pages/AuditPage")),
    },
  ],
} satisfies FeatureModule
