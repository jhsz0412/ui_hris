import { lazy } from "react"
import { CalendarDays, CalendarRange } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Leave",
  routes: [{
    path: "/leave/policies",
    permission: "leave.policies.read",
    label: "Leave Types",
    title: "Leave Types",
    detail: "Configure company leave policies and employment eligibility.",
    icon: CalendarDays,
    page: lazy(() => import("./LeaveTypesPage")),
  }, {
    path: "/leave/calendar",
    permission: "leave.calendar.read",
    label: "Working Calendar",
    title: "Working Calendar",
    detail: "Configure company workweeks and holiday calendars.",
    icon: CalendarRange,
    page: lazy(() => import("./LeaveCalendarPage")),
  }],
} satisfies FeatureModule
