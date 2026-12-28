import { lazy } from "react"
import { Fingerprint } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Timekeeping",
  routes: [{
    path: "/timekeeping/attendance",
    permission: "timekeeping.attendance.read",
    label: "Raw Attendance Logs",
    title: "Raw Attendance Logs",
    detail: "Review read-only raw biometric attendance transactions.",
    icon: Fingerprint,
    page: lazy(() => import("./RawAttendanceLogsPage")),
  }],
} satisfies FeatureModule
