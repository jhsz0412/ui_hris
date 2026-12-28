import { lazy } from "react"
import { BookOpen, Gavel, Scale, ShieldAlert } from "lucide-react"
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
  }, {
    path: "/employee-relations/incidents",
    permission: "employee-relations.incidents.read",
    label: "Incident Reports",
    title: "Incident Reports",
    detail: "Create, assess and track employee relations incidents.",
    icon: ShieldAlert,
    page: lazy(() => import("./IncidentReportsPage")),
  }, {
    path: "/employee-relations/cases",
    permission: "employee-relations.cases.read",
    label: "Disciplinary Cases",
    title: "Disciplinary Cases",
    detail: "Manage confidential respondent cases and proceedings.",
    icon: Gavel,
    page: lazy(() => import("./DisciplinaryCasesPage")),
  }],
} satisfies FeatureModule
