import { expect, it } from "vitest"
import { modules, moduleRoutes } from "@/app/config/modules"

it("registers each backend module once and keeps route paths unique", () => {
  const expected = [
    "Organization", "Identity", "Navigation", "Recruitment", "Onboarding", "Timekeeping", "Scheduling",
    "Leave", "Overtime", "Payroll", "Statutory", "Benefits",
    "Loans", "Performance", "PersonnelManagement", "PersonnelActions", "EmployeeRelations", "Expenses",
    "Offboarding", "Approvals", "Notifications", "Reporting", "Audit",
  ]
  expect(modules.map(module => module.name).sort()).toEqual(expected.sort())
  const paths = ["/", "/login", "/dashboard", "/account", ...moduleRoutes.map(route => route.path)]
  expect(new Set(paths).size).toBe(paths.length)
  for (const route of moduleRoutes) expect(route.permission.trim()).not.toBe("")
})
