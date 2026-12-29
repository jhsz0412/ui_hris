import { lazy } from "react"
import { ClipboardCheck } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Onboarding",
  routes: [{
    path: "/onboarding/overview",
    permission: "onboarding.employees.read",
    label: "Overview",
    title: "Onboarding Overview",
    detail: "Track onboarding progress and deadlines.",
    icon: ClipboardCheck,
    page: lazy(() => import("./OnboardingOverviewPage")),
  }, {
    path: "/onboarding/mine",
    permission: "onboarding.self.own",
    label: "My Onboarding",
    title: "My Onboarding",
    detail: "View your onboarding checklist.",
    icon: ClipboardCheck,
    page: lazy(() => import("./MyOnboardingPage")),
  }, {
    path: "/onboarding/employees",
    permission: "onboarding.employees.read",
    label: "Employee Onboarding",
    title: "Employee Onboarding",
    detail: "Initialize and track onboarding.",
    icon: ClipboardCheck,
    page: lazy(() => import("./EmployeeOnboardingPage")),
  }, {
    path: "/onboarding/templates",
    permission: "onboarding.templates.read",
    label: "Onboarding Templates",
    title: "Onboarding Templates",
    detail: "Configure reusable onboarding checklists.",
    icon: ClipboardCheck,
    page: lazy(() => import("./TemplatesPage")),
  }],
} satisfies FeatureModule
