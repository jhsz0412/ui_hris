import { lazy } from "react"
import { ClipboardCheck } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Onboarding",
  routes: [{
    path: "/onboarding/templates",
    permission: "onboarding.templates.read",
    label: "Onboarding Templates",
    title: "Onboarding Templates",
    detail: "Configure reusable onboarding checklists.",
    icon: ClipboardCheck,
    page: lazy(() => import("./TemplatesPage")),
  }],
} satisfies FeatureModule
