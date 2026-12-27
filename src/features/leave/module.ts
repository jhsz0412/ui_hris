import { lazy } from "react"
import { CalendarDays, CalendarRange, Wallet } from "lucide-react"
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
  }, {
    path: "/leave/balances",
    permission: "leave.balances.read",
    label: "My Balances",
    title: "My Balances",
    detail: "Review your leave balances.",
    icon: Wallet,
    page: lazy(() => import("./MyLeaveBalancesPage")),
  }, {
    path: "/leave/balances/admin",
    permission: "leave.balances.manage",
    label: "Leave Balances",
    title: "Leave Balances",
    detail: "Manage leave periods, opening grants, adjustments, and ledger history.",
    icon: Wallet,
    page: lazy(() => import("./LeaveBalanceAdminPage")),
  }],
} satisfies FeatureModule
