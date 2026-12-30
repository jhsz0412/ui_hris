import { lazy } from "react"
import { Building2, ChartColumn, FileText, HeartHandshake, Users } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Benefits",
  routes: [{
    path: "/benefits/overview",
    permission: "benefits.overview.read",
    title: "Benefits Overview",
    label: "Overview",
    detail: "Review company coverage, utilization and handoffs.",
    icon: ChartColumn,
    page: lazy(() => import("./BenefitsOverviewPage")),
  }, {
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
  }, {
    path: "/benefits/requests",
    permission: "benefits.requests.read",
    title: "Benefit Requests",
    label: "Benefit Requests",
    detail: "Review employee benefit requests, claims and settlement.",
    icon: FileText,
    page: lazy(() => import("./BenefitRequestsPage")),
  }, {
    path: "/benefits/mine",
    permission: "benefits.self.own",
    title: "My Benefits",
    label: "My Benefits",
    detail: "View and request benefits for your employment.",
    icon: HeartHandshake,
    page: lazy(() => import("./MyBenefitsPage")),
  }],
} satisfies FeatureModule
