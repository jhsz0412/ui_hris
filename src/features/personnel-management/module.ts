import { lazy } from "react"
import { ArrowRightLeft, FileText } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "PersonnelManagement",
  routes: [{
    path: "/personnel/contracts",
    permission: "personnel.contracts.read",
    label: "Employment Contracts",
    title: "Employment Contracts",
    detail: "Manage contract approvals, signatures, renewals, terminations and expirations.",
    icon: FileText,
    page: lazy(() => import("./EmploymentContractsPage")),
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
  }],
} satisfies FeatureModule
