import { lazy } from "react"
import { BookOpen, Scale } from "lucide-react"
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
  }, {
    path: "/employee-relations/code-of-conduct",
    permission: "employee-relations.policies.read",
    label: "Code of Conduct",
    title: "Code of Conduct",
    detail: "Manage policy versions, violation categories and offenses.",
    icon: BookOpen,
    page: lazy(() => import("./CodeOfConductPage")),
  }],
} satisfies FeatureModule
