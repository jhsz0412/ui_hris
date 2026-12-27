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
  }, {
    path: "/approvals/inbox",
    permission: "approvals.inbox.read",
    label: "My Approval Inbox",
    title: "My Approval Inbox",
    detail: "Review assigned approval tasks and decision history.",
    icon: ListTree,
    page: lazy(() => import("./MyApprovalInboxPage")),
  }],
} satisfies FeatureModule
