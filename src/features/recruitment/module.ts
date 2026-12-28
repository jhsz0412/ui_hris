import { lazy } from "react"
import { Settings } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Recruitment",
  routes: [{
    path: "/recruitment/settings",
    permission: "recruitment.settings.read",
    label: "Recruitment Settings",
    title: "Recruitment Settings",
    detail: "Configure company recruitment reference values and pipelines.",
    icon: Settings,
    page: lazy(() => import("./RecruitmentSettingsPage")),
  }],
} satisfies FeatureModule
