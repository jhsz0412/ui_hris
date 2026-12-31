import { LoadingState } from "@/components/ui/loading-state"
import { ArrowRightLeft, History, Pencil } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  useEmployeeAssignments,
  useEmployeeEmploymentHistory,
} from "@/features/organization/employees/hooks/use-employees"
import type { Employee } from "@/features/organization/employees/schemas/employee-schema"
import { ProfileDetail, SectionHeader } from "./ProfileShared"
import { formatTimestamp, valueOrDash } from "./profile-utils"
import EmploymentCompanyActions from "@/features/organization/companies/EmploymentCompanyActions"

export default function EmploymentTab({
  employee,
  canManage,
  canReadHistory,
  onEditEmployee,
  onChangeAssignment,
  onChangeEmploymentStatus,
}: {
  employee: Employee
  canManage: boolean
  canReadHistory: boolean
  onEditEmployee: () => void
  onChangeAssignment: () => void
  onChangeEmploymentStatus: () => void
}) {
  const assignmentsQuery = useEmployeeAssignments(employee.id, canReadHistory)
  const historyQuery = useEmployeeEmploymentHistory(employee.id, canReadHistory)
  const assignments = assignmentsQuery.data ?? []
  const employmentHistory = historyQuery.data ?? []
  const editable = canManage && !employee.isArchived

  return <div className="space-y-6">
    {editable && <EmploymentCompanyActions employee={employee} />}
    <section aria-labelledby="employment-master-heading" className="space-y-3">
      <SectionHeader
        id="employment-master-heading"
        title="Employment details"
        description="Current organizational assignment, dates and work contact details."
        action={editable && (
          <Button type="button" variant="outline" size="sm" onClick={onEditEmployee}>
            <Pencil size={14} aria-hidden="true"/> Edit employment details
          </Button>
        )}
      />
      <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
        <ProfileDetail label="Department">{employee.departmentName ?? (employee.departmentId || "—")}</ProfileDetail>
        <ProfileDetail label="Position">{employee.positionName ?? (employee.positionId || "—")}</ProfileDetail>
        <ProfileDetail label="Immediate supervisor">
          {employee.supervisorName ?? (employee.reportsToEmployeeId || "None")}
        </ProfileDetail>
        <ProfileDetail label="Work location">
          {employee.workLocationName ?? (employee.workLocationId || "Not set")}
        </ProfileDetail>
        <ProfileDetail label="Biometrics ID">{valueOrDash(employee.biometricsId)}</ProfileDetail>
        <ProfileDetail label="Employment type">{valueOrDash(employee.employmentTypeName)}</ProfileDetail>
        <ProfileDetail label="Employment status">{valueOrDash(employee.employmentStatusName)}</ProfileDetail>
        <ProfileDetail label="Original hire date">{valueOrDash(employee.originalHireDate)}</ProfileDetail>
        <ProfileDetail label="Current employment start">{valueOrDash(employee.currentEmploymentStartDate)}</ProfileDetail>
        <ProfileDetail label="Regularization date">{valueOrDash(employee.regularizationDate)}</ProfileDetail>
        <ProfileDetail label="Separation date">{valueOrDash(employee.separationDate)}</ProfileDetail>
        <ProfileDetail label="Separation reason">
          {valueOrDash(employee.separationReasonName ?? employee.separationReasonId)}
        </ProfileDetail>
        <ProfileDetail label="Work email">{valueOrDash(employee.workEmail)}</ProfileDetail>
        <ProfileDetail label="Work phone">
          {employee.workPhone
            ? `${employee.workPhone}${employee.workPhoneExtension ? ` ext. ${employee.workPhoneExtension}` : ""}`
            : "—"}
        </ProfileDetail>
      </dl>
    </section>

    <section aria-labelledby="employment-assignments-heading" className="space-y-3">
      <SectionHeader
        id="employment-assignments-heading"
        title="Assignment history"
        description="Effective-dated department, position, supervisor and employment type records."
        action={editable && (
          <Button type="button" variant="outline" size="sm" onClick={onChangeAssignment}>
            <ArrowRightLeft size={14} aria-hidden="true"/> Change assignment
          </Button>
        )}
      />
      {!canReadHistory ? (
        <Alert variant="info" role="status">
          Assignment history requires employees.history.read.
        </Alert>
      ) : assignmentsQuery.isPending ? (
        <LoadingState className="p-0">Loading assignment history…</LoadingState>
      ) : assignmentsQuery.isError ? (
        <div className="space-y-3">
          <Alert variant="destructive">{assignmentsQuery.error.message}</Alert>
          <Button type="button" variant="outline" size="sm"
            onClick={() => assignmentsQuery.refetch()}
            disabled={assignmentsQuery.isFetching}>
            Retry
          </Button>
        </div>
      ) : assignments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No assignment history is recorded.</p>
      ) : (
        <ol className="space-y-3">
          {assignments.map(item => (
            <li key={item.id} className="space-y-2 rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  {`${item.departmentName ?? item.departmentId} · ${item.positionName ?? item.positionId} · ${item.employmentTypeName ?? item.employmentTypeId}`}
                </p>
                <Badge variant={item.isCurrent ? "success" : "muted"}>
                  {item.isCurrent ? "Current" : "Closed"} · {item.isPrimary ? "Primary" : "Secondary"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {`Effective ${item.effectiveFrom} to ${item.effectiveTo ?? "present"}`}
              </p>
              <p className="text-sm text-foreground">
                {`Supervisor: ${item.supervisorName ?? item.supervisorEmployeeId ?? "None"}`}
              </p>
              <p className="text-sm text-foreground">{`Reason: ${item.reason}`}</p>
              <p className="text-xs text-muted-foreground">
                {`Changed by ${item.changedByUserId ?? "system"} · Recorded ${formatTimestamp(item.createdAtUtc)}`}
                {item.personnelActionId ? ` · Personnel action ${item.personnelActionId}` : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>

    <section aria-labelledby="employment-status-history-heading" className="space-y-3">
      <SectionHeader
        id="employment-status-history-heading"
        title="Employment status history"
        description="Effective-dated employment status transitions with reasons and audit details."
        action={editable && (
          <Button type="button" variant="outline" size="sm" onClick={onChangeEmploymentStatus}>
            <History size={14} aria-hidden="true"/> Change employment status
          </Button>
        )}
      />
      {!canReadHistory ? (
        <Alert variant="info" role="status">
          Employment status history requires employees.history.read.
        </Alert>
      ) : historyQuery.isPending ? (
        <LoadingState className="p-0">Loading employment status history…</LoadingState>
      ) : historyQuery.isError ? (
        <div className="space-y-3">
          <Alert variant="destructive">{historyQuery.error.message}</Alert>
          <Button type="button" variant="outline" size="sm"
            onClick={() => historyQuery.refetch()}
            disabled={historyQuery.isFetching}>
            Retry
          </Button>
        </div>
      ) : employmentHistory.length === 0 ? (
        <p className="text-sm text-muted-foreground">No employment status history is recorded.</p>
      ) : (
        <ol className="space-y-3">
          {employmentHistory.map((item, index) => (
            <li key={item.id} className="space-y-2 rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  {item.previousStatusName ?? item.previousStatusId
                    ? `${item.previousStatusName ?? item.previousStatusId} → ${item.newStatusName ?? item.newStatusId}`
                    : `Set to ${item.newStatusName ?? item.newStatusId}`}
                </p>
                <Badge variant={index === 0 ? "success" : "muted"}>
                  {index === 0 ? "Current" : "Historical"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{`Effective ${item.effectiveDate}`}</p>
              <p className="text-sm text-foreground">{`Reason: ${item.reason}`}</p>
              <p className="text-xs text-muted-foreground">
                {`Changed by ${item.changedByUserId ?? "system"} · Recorded ${formatTimestamp(item.createdAtUtc)}`}
                {item.personnelActionId ? ` · Personnel action ${item.personnelActionId}` : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>

    <section aria-labelledby="employment-audit-heading" className="space-y-3">
      <SectionHeader id="employment-audit-heading" title="Record audit"
        description="Creation, update and archival metadata."/>
      <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
        <ProfileDetail label="Created">{formatTimestamp(employee.createdAtUtc)}</ProfileDetail>
        <ProfileDetail label="Last updated">{formatTimestamp(employee.updatedAtUtc)}</ProfileDetail>
        <ProfileDetail label="Archived">{formatTimestamp(employee.archivedAtUtc)}</ProfileDetail>
        <ProfileDetail label="Created by user ID">
          {employee.createdByUserId ? <span className="font-mono text-xs">{employee.createdByUserId}</span> : "—"}
        </ProfileDetail>
        <ProfileDetail label="Updated by user ID">
          {employee.updatedByUserId ? <span className="font-mono text-xs">{employee.updatedByUserId}</span> : "—"}
        </ProfileDetail>
        <ProfileDetail label="Archived by user ID">
          {employee.archivedByUserId ? <span className="font-mono text-xs">{employee.archivedByUserId}</span> : "—"}
        </ProfileDetail>
      </dl>
    </section>
  </div>
}
