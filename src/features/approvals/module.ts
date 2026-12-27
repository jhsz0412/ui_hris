import { lazy } from "react"
import { ListTree } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Approvals",
  routes: [{
    path: "/approvals/workflows",
    permission: "approvals.workflows.read",
    label: "Approval Workflows",
    title: "Approval Workflows",
    detail: "Configure company approval workflows and preview routing.",
    icon: ListTree,
    page: lazy(() => import("./ApprovalWorkflowsPage")),
  }],
} satisfies FeatureModule
