import { LoadingState } from "@/components/ui/loading-state"
import { Archive, ArrowRightLeft, History, IdCard, Pencil } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyIds } from "@/services/company-context"
import { contractsApi } from "@/features/personnel-management/contracts-api"
import {
  useEmployee,
  useEmployeeAssignments,
  useEmployeeEmploymentHistory,
} from "@/features/organization/employees/hooks/use-employees"
import {
  formatEmployeeName,
  type Employee,
} from "@/features/organization/employees/schemas/employee-schema"

function formatDate(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString()
}

function DetailItem({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0 space-y-1">
    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
    <dd className="break-words text-sm text-foreground">{children}</dd>
  </div>
}

function valueOrDash(value?: string | null): string {
  return value || "—"
}

function AuditItem({ label, value }: { label: string; value?: string | null }) {
  return <DetailItem label={label}>
    {value ? <span className="font-mono text-xs">{value}</span> : "—"}
  </DetailItem>
}

export default function EmployeeDetailsDialog({
  employeeId,
  canManage,
  onClose,
  onEdit,
  onRequestArchive,
  onChangeAssignment,
  onChangeEmploymentStatus,
  onOpenProfile,
}: {
  employeeId: string
  canManage: boolean
  onClose: () => void
  onEdit: (employee: Employee) => void
  onRequestArchive: (employee: Employee) => void
  onChangeAssignment: (employee: Employee) => void
  onChangeEmploymentStatus: (employee: Employee) => void
  onOpenProfile: (employee: Employee) => void
}) {
  const canViewPrivate = usePermission("employees.private")
  const canReadHistory = usePermission("employees.history.read")
  const canReadContracts = usePermission("personnel.contracts.read")
  const companyIds = useCompanyIds()
  const employeeQuery = useEmployee(employeeId)
  const employee = employeeQuery.data
  const contractCompanyId = companyIds.length === 1 ? companyIds[0] : null
  const contractsQuery = useQuery({
    queryKey: ["employee-contracts", contractCompanyId, employeeId],
    queryFn: ({ signal }) => contractsApi.list(contractCompanyId!, { employeeId }, signal),
    enabled: Boolean(employee && canReadContracts && contractCompanyId), retry: false,
  })
  const assignmentsQuery = useEmployeeAssignments(employeeId, Boolean(employee) && canReadHistory)
  const employmentHistoryQuery = useEmployeeEmploymentHistory(employeeId, Boolean(employee) && canReadHistory)
  const assignments = assignmentsQuery.data ?? []
  const employmentHistory = employmentHistoryQuery.data ?? []

  return <Dialog
    title={employee ? formatEmployeeName(employee) : "Employee details"}
    description={employee ? `Employee number ${employee.employeeNumber}` : "Employee master record"}
    onClose={onClose}
    size="lg"
  >
    <div className="space-y-5">
      {employeeQuery.isPending ? <LoadingState className="p-0">Loading employee details…</LoadingState> :
        employeeQuery.isError ? <div className="space-y-3">
          <Alert variant="destructive">{employeeQuery.error.message}</Alert>
          <Button type="button" variant="outline" onClick={() => employeeQuery.refetch()}
            disabled={employeeQuery.isFetching}>Retry</Button>
        </div> :
          employee ? <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono text-[11px]">{employee.employeeNumber}</Badge>
                <Badge variant={employee.isArchived ? "muted" : "success"}>
                  {employee.isArchived ? "Archived" : "Active record"}
                </Badge>
                {employee.employmentStatusName && (
                  <Badge variant="info">{employee.employmentStatusName}</Badge>
                )}
              </div>
              {employee.profilePhoto && (
                <img src={employee.profilePhoto} alt={`${formatEmployeeName(employee)} profile photo`}
                  className="size-14 rounded-full border border-border object-cover"/>
              )}
            </div>

            {employee.isArchived && <Alert variant="info" role="status">
              This employee record is archived and read-only.
            </Alert>}

            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Identity and contact</h3>
              <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
                <DetailItem label="Employee number">{employee.employeeNumber}</DetailItem>
                <DetailItem label="Biometrics ID">{valueOrDash(employee.biometricsId)}</DetailItem>
                <DetailItem label="Preferred name">{valueOrDash(employee.preferredName)}</DetailItem>
                <DetailItem label="First name">{employee.firstName}</DetailItem>
                <DetailItem label="Middle name">{valueOrDash(employee.middleName)}</DetailItem>
                <DetailItem label="Last name">{employee.lastName}</DetailItem>
                <DetailItem label="Name suffix">{valueOrDash(employee.nameSuffix)}</DetailItem>
                <DetailItem label="Work email">{valueOrDash(employee.workEmail)}</DetailItem>
                <DetailItem label="Work phone">
                  {employee.workPhone
                    ? `${employee.workPhone}${employee.workPhoneExtension ? ` ext. ${employee.workPhoneExtension}` : ""}`
                    : "—"}
                </DetailItem>
                <DetailItem label="Profile photo">{valueOrDash(employee.profilePhoto)}</DetailItem>
              </dl>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Employment assignment</h3>
              <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
                <DetailItem label="Department">
                  {employee.departmentName ?? (employee.departmentId || "—")}
                </DetailItem>
                <DetailItem label="Position">
                  {employee.positionName ?? (employee.positionId || "—")}
                </DetailItem>
                <DetailItem label="Immediate supervisor">
                  {employee.supervisorName ?? (employee.reportsToEmployeeId || "None")}
                </DetailItem>
                <DetailItem label="Work location">
                  {employee.workLocationName ?? (employee.workLocationId || "Not set")}
                </DetailItem>
                <DetailItem label="Employment type">{valueOrDash(employee.employmentTypeName)}</DetailItem>
                <DetailItem label="Employment status">{valueOrDash(employee.employmentStatusName)}</DetailItem>
                <DetailItem label="Original hire date">{valueOrDash(employee.originalHireDate)}</DetailItem>
                <DetailItem label="Current employment start date">
                  {valueOrDash(employee.currentEmploymentStartDate)}
                </DetailItem>
                <DetailItem label="Regularization date">{valueOrDash(employee.regularizationDate)}</DetailItem>
                <DetailItem label="Separation date">{valueOrDash(employee.separationDate)}</DetailItem>
                <DetailItem label="Separation reason">
                  {valueOrDash(employee.separationReasonName ?? employee.separationReasonId)}
                </DetailItem>
              </dl>
            </section>

            {canReadContracts && contractCompanyId && <section className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Employment contracts</h3>
              {contractsQuery.isPending ? <LoadingState className="p-0">Loading contracts…</LoadingState> : contractsQuery.error
                ? <Alert variant="destructive">{contractsQuery.error.message}</Alert>
                : contractsQuery.data?.length ? <ul className="space-y-2">{contractsQuery.data.map(contract =>
                  <li key={contract.id} className="rounded-lg border border-border p-3 text-sm">
                    <strong>{contract.contractNumber}</strong> · {contract.contractTypeName} · {contract.status}
                    <p>{contract.startDate} to {contract.endDate ?? "open"}</p>
                  </li>)}</ul> : <p className="text-sm text-muted-foreground">No employment contracts recorded.</p>}
              <Link className="text-sm underline" to="/personnel/contracts" onClick={onClose}>View employment contracts</Link>
            </section>}

            <section aria-labelledby="employee-assignment-history-heading" className="space-y-3">
              <div>
                <h3 id="employee-assignment-history-heading" className="text-sm font-semibold text-foreground">
                  Assignment history
                </h3>
                <p className="text-xs text-muted-foreground">
                  Effective-dated department, position, supervisor and employment type records.
                </p>
              </div>
              {assignmentsQuery.isPending ? <LoadingState className="p-0">Loading assignment history…</LoadingState> :
                assignmentsQuery.isError ? <div className="space-y-3">
                  <Alert variant="destructive">{assignmentsQuery.error.message}</Alert>
                  <Button type="button" variant="outline" onClick={() => assignmentsQuery.refetch()}
                    disabled={assignmentsQuery.isFetching}>Retry</Button>
                </div> :
                  assignments.length === 0
                    ? <p className="text-sm text-muted-foreground">No assignment history is recorded.</p>
                    : <ol className="space-y-3">
                      {assignments.map(item => <li key={item.id}
                        className="space-y-2 rounded-lg border border-border bg-card p-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p className="text-sm font-medium text-foreground">
                            {`${item.departmentName ?? item.departmentId} · ${item.positionName ?? item.positionId} · ${item.employmentTypeName ?? item.employmentTypeId}`}
                          </p>
                          <Badge variant={item.isCurrent ? "success" : "muted"}>
                            {item.isCurrent ? "Current" : "Closed"}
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
                          {`Changed by ${item.changedByUserId ?? "system"} · Recorded ${formatDate(item.createdAtUtc)}`}
                          {item.personnelActionId ? ` · Personnel action ${item.personnelActionId}` : ""}
                        </p>
                      </li>)}
                    </ol>}
            </section>

            <section aria-labelledby="employee-status-history-heading" className="space-y-3">
              <div>
                <h3 id="employee-status-history-heading" className="text-sm font-semibold text-foreground">
                  Employment status history
                </h3>
                <p className="text-xs text-muted-foreground">
                  Effective-dated employment status transitions with reasons and audit details.
                </p>
              </div>
              {employmentHistoryQuery.isPending ? <LoadingState className="p-0">Loading employment status history…</LoadingState> :
                employmentHistoryQuery.isError ? <div className="space-y-3">
                  <Alert variant="destructive">{employmentHistoryQuery.error.message}</Alert>
                  <Button type="button" variant="outline" onClick={() => employmentHistoryQuery.refetch()}
                    disabled={employmentHistoryQuery.isFetching}>Retry</Button>
                </div> :
                  employmentHistory.length === 0
                    ? <p className="text-sm text-muted-foreground">No employment status history is recorded.</p>
                    : <ol className="space-y-3">
                      {employmentHistory.map((item, index) => <li key={item.id}
                        className="space-y-2 rounded-lg border border-border bg-card p-3">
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
                        <p className="text-xs text-muted-foreground">
                          {`Effective ${item.effectiveDate}`}
                        </p>
                        <p className="text-sm text-foreground">{`Reason: ${item.reason}`}</p>
                        <p className="text-xs text-muted-foreground">
                          {`Changed by ${item.changedByUserId ?? "system"} · Recorded ${formatDate(item.createdAtUtc)}`}
                          {item.personnelActionId ? ` · Personnel action ${item.personnelActionId}` : ""}
                        </p>
                      </li>)}
                    </ol>}
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Personal information</h3>
              {canViewPrivate ? (
                <>
                  <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
                    <DetailItem label="Date of birth">{valueOrDash(employee.dateOfBirth)}</DetailItem>
                    <DetailItem label="Sex code">{valueOrDash(employee.sexCode)}</DetailItem>
                    <DetailItem label="Civil status code">{valueOrDash(employee.civilStatusCode)}</DetailItem>
                    <DetailItem label="Nationality code">{valueOrDash(employee.nationalityCode)}</DetailItem>
                  </dl>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      Contact, address, emergency, family and government identification records are kept on the
                      Employee 201 profile.
                    </p>
                    <Button type="button" variant="outline" onClick={() => onOpenProfile(employee)}>
                      <IdCard size={14} aria-hidden="true"/>
                      {canManage && !employee.isArchived ? "Manage 201 profile" : "View 201 profile"}
                    </Button>
                  </div>
                </>
              ) : (
                <Alert variant="info">
                  Private personal fields (date of birth, sex, civil status and nationality) require employees.private.
                </Alert>
              )}
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Audit</h3>
              <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
                <DetailItem label="Created">{formatDate(employee.createdAtUtc)}</DetailItem>
                <DetailItem label="Last updated">{formatDate(employee.updatedAtUtc)}</DetailItem>
                <DetailItem label="Archived">{formatDate(employee.archivedAtUtc)}</DetailItem>
                <AuditItem label="Created by user ID" value={employee.createdByUserId}/>
                <AuditItem label="Updated by user ID" value={employee.updatedByUserId}/>
                <AuditItem label="Archived by user ID" value={employee.archivedByUserId}/>
              </dl>
            </section>

            {canManage && !employee.isArchived && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <Button type="button" onClick={() => onChangeAssignment(employee)}>
                  <ArrowRightLeft size={14} aria-hidden="true"/> Change assignment
                </Button>
                <Button type="button" onClick={() => onChangeEmploymentStatus(employee)}>
                  <History size={14} aria-hidden="true"/> Change employment status
                </Button>
                <Button type="button" onClick={() => onEdit(employee)}>
                  <Pencil size={14} aria-hidden="true"/> Edit employee
                </Button>
                <Button type="button" variant="destructive" onClick={() => onRequestArchive(employee)}>
                  <Archive size={14} aria-hidden="true"/> Archive employee
                </Button>
              </div>
            )}

            {!canManage && <Alert variant="info" role="status">
              You have read-only access to employees. Contact an administrator to make changes.
            </Alert>}
          </> : null}
    </div>
  </Dialog>
}
