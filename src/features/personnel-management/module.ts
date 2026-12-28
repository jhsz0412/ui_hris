import { lazy } from "react"
import { ArrowRightLeft, FileText, History, LayoutDashboard } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "PersonnelManagement",
  routes: [{
    path: "/personnel/overview",
    permission: "personnel.overview.read",
    label: "Personnel Overview",
    title: "Personnel Overview",
    detail: "Review contract expirations, approval queues, and movement execution.",
    icon: LayoutDashboard,
    page: lazy(() => import("./PersonnelOverviewPage")),
  }, {
    path: "/personnel/contracts",
    permission: "personnel.contracts.read",
    label: "Employment Contracts",
    title: "Employment Contracts",
    detail: "Manage contract approvals, signatures, renewals, terminations and expirations.",
    icon: FileText,
    page: lazy(() => import("./EmploymentContractsPage")),
  }, {
    path: "/personnel/movements",
    permission: "personnel.movements.read",
    label: "Employee Movements",
    title: "Employee Movements",
    detail: "Prepare and track company and cross-company employee movements.",
    icon: ArrowRightLeft,
    page: lazy(() => import("./EmployeeMovementsPage")),
  }, {
    path: "/personnel/contract-types",
    permission: "personnel.contract-types.read",
    label: "Contract Types",
    title: "Contract Types",
    detail: "Configure company contract types used by employment contracts.",
    icon: FileText,
    page: lazy(() => import("./ContractTypesPage")),
  }, {
    path: "/personnel/movement-types",
    permission: "personnel.movement-types.read",
    label: "Movement Types",
    title: "Movement Types",
    detail: "Configure company employee movement types.",
    icon: ArrowRightLeft,
    page: lazy(() => import("./MovementTypesPage")),
  }, {
    path: "/personnel/history",
    permission: "personnel.history.read",
    label: "Employment History",
    title: "Employment History",
    detail: "Browse a read-only timeline of organization, contract, and movement history.",
    icon: History,
    page: lazy(() => import("./EmploymentHistoryPage")),
  }],
} satisfies FeatureModule
