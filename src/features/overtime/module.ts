import type { FeatureModule } from "@/types/module"
import { lazy } from "react"
import { Settings } from "lucide-react"

export default {
  name: "Overtime",
  routes: [{
    path: "/overtime/policies",
    permission: "overtime.policies.read",
    title: "Overtime Policies",
    label: "Overtime Policies",
    detail: "Review and publish company overtime policies.",
    icon: Settings,
    page: lazy(() => import("./OvertimePoliciesPage")),
  }],
} satisfies FeatureModule
