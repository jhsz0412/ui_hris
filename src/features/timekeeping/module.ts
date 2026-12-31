import { lazy } from "react"
import { CalendarDays, ClipboardCheck, Fingerprint } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Timekeeping",
  routes: [{
    path: "/timekeeping/overview",
    permission: "timekeeping.applications.read",
    label: "Attendance Overview",
    title: "Attendance Overview",
    detail: "Review pending applications and approved attendance exceptions.",
    icon: CalendarDays,
    page: lazy(async () => ({ default: (await import("./AttendanceApplicationsPage")).AttendanceOverviewPage })),
  }, {
    path: "/timekeeping/attendance",
    permission: "timekeeping.attendance.read",
    label: "Raw Attendance Logs",
    title: "Raw Attendance Logs",
    detail: "Review read-only raw biometric attendance transactions.",
    icon: Fingerprint,
    page: lazy(() => import("./RawAttendanceLogsPage")),
  }, {
    path: "/timekeeping/applications",
    permission: "timekeeping.applications.read",
    label: "Attendance Applications",
    title: "Attendance Applications",
    detail: "Review company attendance applications and approval history.",
    icon: ClipboardCheck,
    page: lazy(() => import("./AttendanceApplicationsPage")),
  }, {
    path: "/timekeeping/my-applications",
    permission: "timekeeping.applications.mine",
    label: "My Attendance Applications",
    title: "My Attendance Applications",
    detail: "File and track your attendance applications.",
    icon: ClipboardCheck,
    page: lazy(async () => ({ default: (await import("./AttendanceApplicationsPage")).MyAttendanceApplicationsPage })),
  }],
} satisfies FeatureModule
