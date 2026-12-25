import type { FeatureModule } from "@/types/module"
import { lazy } from "react"
import { ContactRound, Building2, BriefcaseBusiness, Tags } from "lucide-react"

export default {
  name: "Organization",
  routes: [
    {
      path: "/organization/employees",
      permission: "employees.read",
      label: "Employees",
      title: "Employees",
      detail: "Find employees by name or number.",
      icon: ContactRound,
      page: lazy(() => import("@/features/organization/employees/pages/EmployeesPage")),
    },
    {
      path: "/organization/departments",
      permission: "departments.read",
      label: "Departments",
      title: "Departments",
      detail: "Browse organizational departments.",
      icon: Building2,
      page: lazy(() => import("@/features/organization/departments/pages/DepartmentsPage")),
    },
    {
      path: "/organization/positions",
      permission: "positions.read",
      label: "Positions",
      title: "Positions",
      detail: "Browse positions in the organization.",
      icon: BriefcaseBusiness,
      page: lazy(() => import("@/features/organization/positions/pages/PositionsPage")),
    },
    {
      path: "/organization/employment-classifications",
      permission: "employment.read",
      label: "Employment classifications",
      title: "Employment classifications",
      detail: "Configure employment types, statuses and status transitions.",
      icon: Tags,
      page: lazy(() => import("@/features/organization/employment/pages/EmploymentClassificationsPage")),
    },
  ],
} satisfies FeatureModule
