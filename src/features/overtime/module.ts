import type { FeatureModule } from "@/types/module"
import { lazy } from "react"
import { ChartColumn, ClipboardCheck, FileText, Settings } from "lucide-react"

export default {
  name: "Overtime",
  routes: [{
    path: "/overtime/overview",
    permission: "overtime.overview.read",
    title: "Overtime Overview",
    label: "Overview",
    detail: "Review overtime volume, verification, and compensation.",
    icon: ChartColumn,
    page: lazy(() => import("./OvertimeOverviewPage")),
  }, {
    path: "/overtime/requests",
    permission: "overtime.requests.read",
    title: "Overtime Requests",
    label: "Overtime Requests",
    detail: "File and track overtime requests.",
    icon: FileText,
    page: lazy(() => import("./OvertimeRequestsPage")),
  }, {
    path: "/overtime/verification",
    permission: "overtime.verification.read",
    title: "Overtime Verification",
    label: "Overtime Verification",
    detail: "Verify actual work and review authorized attendance evidence.",
    icon: ClipboardCheck,
    page: lazy(() => import("./OvertimeVerificationPage")),
  }, {
    path: "/overtime/policies",
    permission: "overtime.policies.read",
    title: "Overtime Policies",
    label: "Overtime Policies",
    detail: "Review and publish company overtime policies.",
    icon: Settings,
    page: lazy(() => import("./OvertimePoliciesPage")),
  }, {
    path: "/overtime/mine",
    permission: "overtime.self.own",
    title: "My Overtime",
    label: "My Overtime",
    detail: "File and track your own overtime.",
    icon: FileText,
    page: lazy(() => import("./MyOvertimePage")),
  }],
} satisfies FeatureModule
