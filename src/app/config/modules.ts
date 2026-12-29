import onboarding from "@/features/onboarding/module"
import organization from "@/features/organization/module"
import identity from "@/features/identity/module"
import navigation from "@/features/navigation/module"
import recruitment from "@/features/recruitment/module"
import timekeeping from "@/features/timekeeping/module"
import scheduling from "@/features/scheduling/module"
import leave from "@/features/leave/module"
import overtime from "@/features/overtime/module"
import payroll from "@/features/payroll/module"
import statutory from "@/features/statutory/module"
import benefits from "@/features/benefits/module"
import loans from "@/features/loans/module"
import performance from "@/features/performance/module"
import personnelManagement from "@/features/personnel-management/module"
import personnelActions from "@/features/personnel-actions/module"
import employeeRelations from "@/features/employee-relations/module"
import expenses from "@/features/expenses/module"
import offboarding from "@/features/offboarding/module"
import approvals from "@/features/approvals/module"
import notifications from "@/features/notifications/module"
import reporting from "@/features/reporting/module"
import audit from "@/features/audit/module"
import type { FeatureModule } from "@/types/module"

export const modules: FeatureModule[] = [
  organization,
  identity,
  navigation,
  recruitment,
  onboarding,
  timekeeping,
  scheduling,
  leave,
  overtime,
  payroll,
  statutory,
  benefits,
  loans,
  performance,
  personnelManagement,
  personnelActions,
  employeeRelations,
  expenses,
  offboarding,
  approvals,
  notifications,
  reporting,
  audit,
]

export const moduleRoutes = modules.flatMap(module => module.routes)
