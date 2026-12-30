import { lazy } from "react"
import { Building2, FileText, Users } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Benefits",
  routes: [{
    path: "/benefits/plans",
    permission: "benefits.plans.read",
    title: "Benefit Plans",
    label: "Benefit Plans",
    detail: "Configure benefit categories, types, plans and revisions.",
    icon: FileText,
    page: lazy(() => import("./PlansPage")),
  }, {
    path: "/benefits/providers",
    permission: "benefits.providers.read",
    title: "Benefit Providers",
    label: "Benefit Providers",
    detail: "Manage HMO, insurance and third-party providers.",
    icon: Building2,
    page: lazy(() => import("./ProvidersPage")),
  }, {
    path: "/benefits/employees",
    permission: "benefits.employees.read",
    title: "Employee Benefits",
    label: "Employee Benefits",
    detail: "Review employee benefit eligibility and statutory membership records.",
    icon: Users,
    page: lazy(() => import("./EmployeeBenefitsPage")),
  }],
} satisfies FeatureModule
