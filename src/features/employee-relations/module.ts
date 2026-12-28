import { lazy } from "react"
import { Scale } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "EmployeeRelations",
  routes: [{
    path: "/employee-relations/reference-data",
    permission: "employee-relations.references.read",
    label: "Reference Data",
    title: "Reference Data",
    detail: "Configure company Employee Relations reference values.",
    icon: Scale,
    page: lazy(() => import("./ReferenceDataPage")),
  }],
} satisfies FeatureModule
