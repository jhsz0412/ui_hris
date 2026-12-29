import { lazy } from "react"
import { ClipboardCheck } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Performance",
  routes: [{
    path: "/performance/overview",
    permission: "performance.overview.read",
    title: "Performance Overview",
    label: "Overview",
    detail: "Track evaluation progress and released ratings.",
    icon: ClipboardCheck,
    page: lazy(() => import("./PerformanceOverviewPage")),
  }, {
    path: "/performance/templates",
    permission: "performance.templates.read",
    title: "Evaluation Templates",
    label: "Evaluation Templates",
    detail: "Configure evaluation criteria and rating scales.",
    icon: ClipboardCheck,
    page: lazy(() => import("./TemplatesPage")),
  }, {
    path: "/performance/periods",
    permission: "performance.periods.read",
    title: "Evaluation Periods",
    label: "Evaluation Periods",
    detail: "Configure evaluation cycles and assignments.",
    icon: ClipboardCheck,
    page: lazy(() => import("./PeriodsPage")),
  }, {
    path: "/performance/evaluations",
    permission: "performance.evaluations.read",
    title: "Employee Evaluations",
    label: "Employee Evaluations",
    detail: "Review assigned evaluations and progress.",
    icon: ClipboardCheck,
    page: lazy(() => import("./EvaluationsPage")),
  }, {
    path: "/performance/mine",
    permission: "performance.self.own",
    title: "My Performance",
    label: "My Performance",
    detail: "See your assigned evaluations and goals.",
    icon: ClipboardCheck,
    page: lazy(() => import("./MyPerformancePage")),
  }, {
    path: "/performance/plans",
    permission: "performance.plans.read",
    title: "Improvement Plans",
    label: "Improvement Plans",
    detail: "Track improvement objectives, support, and reviews.",
    icon: ClipboardCheck,
    page: lazy(() => import("./ImprovementPlansPage")),
  }],
} satisfies FeatureModule
