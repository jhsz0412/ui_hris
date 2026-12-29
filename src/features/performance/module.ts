import { lazy } from "react"
import { ClipboardCheck } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Performance",
  routes: [{
    path: "/performance/templates",
    permission: "performance.templates.read",
    title: "Evaluation Templates",
    label: "Evaluation Templates",
    detail: "Configure evaluation criteria and rating scales.",
    icon: ClipboardCheck,
    page: lazy(() => import("./TemplatesPage")),
  }],
} satisfies FeatureModule
