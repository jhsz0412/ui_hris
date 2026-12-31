import { LoadingState } from "@/components/ui/loading-state"
import { useRef } from "react"
import { Alert } from "@/components/ui/alert"
import { PageHeader } from "@/components/ui/page-header"
import EmployeeDocumentsSection from "@/features/organization/employees/components/EmployeeDocumentsSection"
import RequirementsTab from "@/features/organization/employees/components/profile/RequirementsTab"
import { useAccount } from "@/features/auth/hooks/use-account"
import { useMyEmployeeCompleteness } from "@/features/organization/employees/hooks/use-employees"

export default function EmployeeSelfServicePage() {
  const account = useAccount()
  const employeeId = account.data?.employeeId ?? null
  const completeness = useMyEmployeeCompleteness(employeeId)
  const documentsRef = useRef<HTMLDivElement>(null)

  if (account.isPending) return <LoadingState className="p-0">Loading your employee account…</LoadingState>
  if (account.isError) return <Alert variant="destructive">{account.error.message}</Alert>
  if (!employeeId) return <Alert variant="warning">Your account is not linked to an employee in the selected company.</Alert>

  return <div className="space-y-6">
    <PageHeader title="My employee documents"
      description="View your authorized employee documents, requirements, verification results and expiration dates."/>
    <RequirementsTab
      employeeId={employeeId}
      canManageRequirements={false}
      completeness={completeness.data}
      isPending={completeness.isPending}
      error={completeness.error?.message}
      onRetry={() => void completeness.refetch()}
      onOpenDocuments={() => documentsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
    />
    <div ref={documentsRef} className="scroll-mt-6">
      <EmployeeDocumentsSection
        employeeId={employeeId}
        canManage={false}
        canVerify={false}
        isArchived={false}
        selfService
      />
    </div>
  </div>
}
