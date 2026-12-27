import { lazy } from "react"
import { CalendarRange } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Scheduling",
  routes: [{
    path: "/scheduling/shifts",
    permission: "scheduling.shifts.read",
    label: "Shift Definitions",
    title: "Shift Definitions",
    detail: "Configure company shift times and breaks.",
    icon: CalendarRange,
    page: lazy(() => import("./ShiftDefinitionsPage")),
  }, {
    path: "/scheduling/patterns",
    permission: "scheduling.patterns.read",
    label: "Schedule Patterns",
    title: "Schedule Patterns",
    detail: "Configure weekly and rotating schedules.",
    icon: CalendarRange,
    page: lazy(() => import("./SchedulePatternsPage")),
  }],
} satisfies FeatureModule
