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
  }, {
    path: "/scheduling/administration",
    permission: "scheduling.schedules.read",
    label: "Schedule Administration",
    title: "Schedule Administration",
    detail: "Assign and publish company schedules.",
    icon: CalendarRange,
    page: lazy(() => import("./ScheduleAdministrationPage")),
  }, {
    path: "/scheduling/mine",
    permission: "scheduling.mine.read",
    label: "My Schedule",
    title: "My Schedule",
    detail: "View published shifts and rest days.",
    icon: CalendarRange,
    page: lazy(() => import("./MySchedulePage")),
  }, {
    path: "/scheduling/calendar",
    permission: "leave.calendar.read",
    label: "Working Calendar",
    title: "Working Calendar",
    detail: "Manage holidays and the legacy company workweek.",
    icon: CalendarRange,
    page: lazy(() => import("../leave/LeaveCalendarPage")),
  }, {
    path: "/scheduling/changes",
    permission: "scheduling.changes.read",
    label: "Change Schedule",
    title: "Change Schedule",
    detail: "Request changes to future published schedules.",
    icon: CalendarRange,
    page: lazy(() => import("./ScheduleChangesPage")),
  }],
} satisfies FeatureModule
