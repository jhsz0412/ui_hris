import { lazy } from "react"
import { FileText, Settings } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Recruitment",
  routes: [{
    path: "/recruitment/my-manpower",
    permission: "recruitment.manpower.own",
    label: "My Manpower Requests",
    title: "My Manpower Requests",
    detail: "Submit and track your manpower requests.",
    icon: FileText,
    page: lazy(() => import("./ManpowerPage")),
  }, {
    path: "/recruitment/manpower",
    permission: "recruitment.manpower.read",
    label: "Manage Manpower Requests",
    title: "Manage Manpower Requests",
    detail: "Review and manage company manpower requests.",
    icon: FileText,
    page: lazy(() => import("./ManpowerPage")),
  }, {
    path: "/recruitment/settings",
    permission: "recruitment.settings.read",
    label: "Recruitment Settings",
    title: "Recruitment Settings",
    detail: "Configure company recruitment reference values and pipelines.",
    icon: Settings,
    page: lazy(() => import("./RecruitmentSettingsPage")),
  }],
} satisfies FeatureModule
