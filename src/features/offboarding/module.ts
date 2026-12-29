import { lazy } from "react"
import { ClipboardCheck } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Offboarding",
  routes: [{
    path: "/offboarding/employees",
    permission: "offboarding.employees.read",
    label: "Employee Offboarding",
    title: "Employee Offboarding",
    detail: "Initialize and track employee clearance.",
    icon: ClipboardCheck,
    page: lazy(() => import("./EmployeeOffboardingPage")),
  }, {
    path: "/offboarding/requests",
    permission: "offboarding.requests.read",
    label: "Separation Requests",
    title: "Separation Requests",
    detail: "Review company separation requests and approvals.",
    icon: ClipboardCheck,
    page: lazy(() => import("./SeparationRequestsPage")),
  }, {
    path: "/offboarding/templates",
    permission: "offboarding.templates.read",
    label: "Offboarding Templates",
    title: "Offboarding Templates",
    detail: "Configure reusable clearance checklists.",
    icon: ClipboardCheck,
    page: lazy(() => import("./TemplatesPage")),
  }],
} satisfies FeatureModule
