import { lazy } from "react"
import { Briefcase, FileText, Settings, Users } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Recruitment",
  routes: [{
    path: "/recruitment/my-manpower",
    permission: "recruitment.manpower.own",
    label: "My Manpower Requests",
    title: "My Manpower Requests",
    detail: "Submit and track your manpower requests.",
    icon: FileText,
    page: lazy(() => import("./ManpowerPage")),
  }, {
    path: "/recruitment/manpower",
    permission: "recruitment.manpower.read",
    label: "Manage Manpower Requests",
    title: "Manage Manpower Requests",
    detail: "Review and manage company manpower requests.",
    icon: FileText,
    page: lazy(() => import("./ManpowerPage")),
  }, {
    path: "/recruitment/vacancies",
    permission: "recruitment.vacancies.read",
    label: "Job Requisitions and Vacancies",
    title: "Job Requisitions and Vacancies",
    detail: "Allocate approved headcount and manage vacancies.",
    icon: Briefcase,
    page: lazy(() => import("./VacanciesPage")),
  }, {
    path: "/recruitment/postings",
    permission: "recruitment.postings.read",
    label: "Job Postings",
    title: "Job Postings",
    detail: "Preview and publish vacancy postings by channel.",
    icon: FileText,
    page: lazy(() => import("./JobPostingsPage")),
  }, {
    path: "/recruitment/candidates",
    permission: "recruitment.candidates.read",
    label: "Candidates",
    title: "Candidates",
    detail: "Manage candidate profiles and application history.",
    icon: Users,
    page: lazy(() => import("./CandidatesPage")),
  }, {
    path: "/recruitment/talent-pool",
    permission: "recruitment.candidates.read",
    label: "Talent Pool",
    title: "Talent Pool",
    detail: "Find candidates by category, tags, and availability.",
    icon: Users,
    page: lazy(() => import("./CandidatesPage")),
  }, {
    path: "/recruitment/settings",
    permission: "recruitment.settings.read",
    label: "Recruitment Settings",
    title: "Recruitment Settings",
    detail: "Configure company recruitment reference values and pipelines.",
    icon: Settings,
    page: lazy(() => import("./RecruitmentSettingsPage")),
  }],
} satisfies FeatureModule
