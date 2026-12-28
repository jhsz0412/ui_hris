import { lazy } from "react"
import { BookOpen, Gavel, Mail, MailWarning, Scale, Search, ShieldAlert } from "lucide-react"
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
  }, {
    path: "/employee-relations/notices",
    permission: "employee-relations.notices.read",
    label: "Notice to Explain",
    title: "Notice to Explain",
    detail: "Issue, serve and track Notices to Explain.",
    icon: MailWarning,
    page: lazy(() => import("./NoticesPage")),
  }, {
    path: "/employee-relations/my-notices",
    permission: "employee-relations.notices.my",
    label: "My Notices",
    title: "My Notices",
    detail: "Review released notices and submit explanations.",
    icon: Mail,
    page: lazy(() => import("./MyNoticesPage")),
  }, {
    path: "/employee-relations/investigations",
    permission: "employee-relations.investigations.read",
    label: "Investigations",
    title: "Investigations",
    detail: "Manage investigations, findings and evidence.",
    icon: Search,
    page: lazy(() => import("./InvestigationsPage")),
  }, {
    path: "/employee-relations/decisions",
    permission: "employee-relations.decisions.read",
    label: "Notice of Decision",
    title: "Notice of Decision",
    detail: "Draft and track Notices of Decision.",
    icon: Scale,
    page: lazy(() => import("./DecisionsPage")),
  }],
} satisfies FeatureModule
