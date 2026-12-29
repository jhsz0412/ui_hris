import { lazy } from "react"
import { ClipboardCheck } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Offboarding",
  routes: [{
    path: "/offboarding/templates",
    permission: "offboarding.templates.read",
    label: "Offboarding Templates",
    title: "Offboarding Templates",
    detail: "Configure reusable clearance checklists.",
    icon: ClipboardCheck,
    page: lazy(() => import("./TemplatesPage")),
  }],
} satisfies FeatureModule
