import { handleTabKeys } from "@/components/ui/tab-keys"
import { LoadingState } from "@/components/ui/loading-state"
import { useMemo, useState } from "react"
import { Archive, ArrowLeft, Pencil, UserRound } from "lucide-react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { usePermission } from "@/features/auth/hooks/use-account"
import {
  deleteEmployeeAddress,
  deleteEmployeeEducation,
  deleteEmployeeEligibility,
  deleteEmployeeEmergencyContact,
  deleteEmployeeFamilyMember,
  deleteEmployeeGovernmentIdentification,
  deleteEmployeeLicense,
  deleteEmployeeReference,
  deleteEmployeeSkill,
  deleteEmployeeTraining,
  deleteEmployeeWorkExperience,
} from "@/features/organization/employees/api/employee-profile-api"
import EmployeeArchiveDialog from "@/features/organization/employees/components/EmployeeArchiveDialog"
import EmployeeAssignmentChangeDialog from "@/features/organization/employees/components/EmployeeAssignmentChangeDialog"
import EmployeeDocumentsSection from "@/features/organization/employees/components/EmployeeDocumentsSection"
import EmployeeEmploymentStatusChangeDialog from "@/features/organization/employees/components/EmployeeEmploymentStatusChangeDialog"
import EmployeeFormDialog from "@/features/organization/employees/components/EmployeeFormDialog"
import EmployeeSourceRecordTabs from "@/features/organization/employees/components/EmployeeSourceRecordTabs"
import { PerformanceHistoryPanel } from "@/features/performance/PerformanceHistoryPanel"
import { EmployeeBenefitHistory } from "@/features/benefits/EmployeeBenefitHistory"
import { EmployeeOvertimeHistory } from "@/features/overtime/EmployeeOvertimeHistory"
import { EmployeeAttendanceHistory } from "@/features/timekeeping/EmployeeAttendanceHistory"
import EmploymentTab from "@/features/organization/employees/components/profile/EmploymentTab"
import FamilyTab from "@/features/organization/employees/components/profile/FamilyTab"
import OverviewTab from "@/features/organization/employees/components/profile/OverviewTab"
import PersonalTab from "@/features/organization/employees/components/profile/PersonalTab"
import RequirementsTab from "@/features/organization/employees/components/profile/RequirementsTab"
import {
  ProfileDeleteDialog,
  ProfileEditorDialog,
} from "@/features/organization/employees/components/profile/ProfileShared"
import type {
  ProfileDeleteTarget,
  ProfileEditor,
  ProfileTab,
} from "@/features/organization/employees/components/profile/profile-utils"
import QualificationsTab from "@/features/organization/employees/components/profile/QualificationsTab"
import {
  useEmployeeProfile,
  useEmployeeProfileMutation,
} from "@/features/organization/employees/hooks/use-employee-profile"
import {
  useArchiveEmployee,
  useEmployee,
  useEmployeeCompleteness,
} from "@/features/organization/employees/hooks/use-employees"
import { formatEmployeeName } from "@/features/organization/employees/schemas/employee-schema"
import { useCompanyIds } from "@/services/company-context"

const ALL_TABS: { id: ProfileTab; label: string; gate?: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "personal", label: "Personal", gate: "private" },
  { id: "employment", label: "Employment" },
  { id: "family", label: "Family", gate: "private" },
  { id: "qualifications", label: "Qualifications", gate: "private" },
  { id: "documents", label: "Documents", gate: "documents" },
  { id: "requirements", label: "Requirements", gate: "documents" },
  { id: "contracts", label: "Contracts", gate: "personnel.contracts.read" },
  { id: "movements", label: "Movements", gate: "personnel.movements.read" },
  { id: "performance", label: "Performance", gate: "performance.history.read" },
  { id: "benefits", label: "Benefits", gate: "benefits.employees.read" },
  { id: "overtime", label: "Overtime", gate: "overtime.history.read" },
  { id: "attendance", label: "Attendance", gate: "timekeeping.applications.read" },
  { id: "relations", label: "Relations", gate: "employee-relations.history.read" },
]

export default function EmployeeProfilePage() {
  const { employeeId = "" } = useParams<{ employeeId: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const canManageEmployees = usePermission("employees.manage")
  const canReadPrivate = usePermission("employees.private")
  const canReadHistory = usePermission("employees.history.read")
  const canReadDocuments = usePermission("employees.documents.read")
  const canManageDocuments = usePermission("employees.documents.manage")
  const canVerifyDocuments = usePermission("employees.documents.verify")
  const canManageDocumentRequirements = usePermission("employees.documents.requirements.manage")
  const canReadContracts = usePermission("personnel.contracts.read")
  const canReadMovements = usePermission("personnel.movements.read")
  const canReadPerformance = usePermission("performance.history.read")
  const canReadBenefits = usePermission("benefits.employees.read")
  const canReadOvertime = usePermission("overtime.history.read")
  const canReadAttendance = usePermission("timekeeping.applications.read")
  const canReadRelations = usePermission("employee-relations.history.read")
  const canReadOnboarding = usePermission("onboarding.employees.read")
  const companyIds = useCompanyIds()
  const sourceCompanyId = companyIds.length === 1 ? companyIds[0] : null
  const canManage = canManageEmployees && canReadPrivate

  const employeeQuery = useEmployee(employeeId || null)
  const employee = employeeQuery.data
  const completenessQuery = useEmployeeCompleteness(employeeId || null, Boolean(employee))
  const completeness = completenessQuery.data

  const effectivePrivate = canReadPrivate && (completeness ? completeness.privateAccess : true)
  const effectiveDocuments = canReadDocuments && (completeness ? completeness.documentsAccess : true)
  const effectiveHistory = canReadHistory && (completeness ? completeness.historyAccess : true)

  const visibleTabs = useMemo(
    () => ALL_TABS.filter(tab => {
      if (tab.gate === "private") return effectivePrivate
      if (tab.gate === "documents") return effectiveDocuments
      if (tab.gate === "personnel.contracts.read") return canReadContracts
      if (tab.gate === "personnel.movements.read") return canReadMovements
      if (tab.gate === "performance.history.read") return canReadPerformance && sourceCompanyId !== null
      if (tab.gate === "benefits.employees.read") return canReadBenefits && sourceCompanyId !== null
      if (tab.gate === "overtime.history.read") return canReadOvertime && sourceCompanyId !== null
      if (tab.gate === "timekeeping.applications.read") return canReadAttendance && sourceCompanyId !== null
      if (tab.gate === "employee-relations.history.read") return canReadRelations
      return true
    }),
    [effectivePrivate, effectiveDocuments, canReadContracts, canReadMovements, canReadRelations, canReadPerformance, canReadBenefits,
      canReadOvertime, canReadAttendance, sourceCompanyId],
  )

  const requestedTab = searchParams.get("tab") as ProfileTab | null
  const activeTab: ProfileTab = visibleTabs.some(tab => tab.id === requestedTab)
    ? (requestedTab as ProfileTab)
    : "overview"

  function selectTab(next: ProfileTab) {
    setNotice("")
    if (next === "overview") {
      setSearchParams({}, { replace: true })
    } else {
      setSearchParams({ tab: next }, { replace: true })
    }
  }

  const needsProfile = effectivePrivate && (
    activeTab === "personal" || activeTab === "family" || activeTab === "qualifications"
  )
  const profileQuery = useEmployeeProfile(employeeId || null, Boolean(employee) && needsProfile)

  const [notice, setNotice] = useState("")
  const [editMasterOpen, setEditMasterOpen] = useState(false)
  const [movement, setMovement] = useState<"assignment" | "status" | null>(null)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [archiveError, setArchiveError] = useState("")
  const [editor, setEditor] = useState<ProfileEditor | null>(null)
  const [deleting, setDeleting] = useState<ProfileDeleteTarget | null>(null)

  const archiveMutation = useArchiveEmployee()

  const deleteMutation = useEmployeeProfileMutation(employeeId,
    (variables: ProfileDeleteTarget) => {
      switch (variables.kind) {
        case "address": return deleteEmployeeAddress(employeeId, variables.id, variables.rowVersion)
        case "emergency": return deleteEmployeeEmergencyContact(employeeId, variables.id, variables.rowVersion)
        case "family": return deleteEmployeeFamilyMember(employeeId, variables.id, variables.rowVersion)
        case "government": return deleteEmployeeGovernmentIdentification(employeeId, variables.id, variables.rowVersion)
        case "education": return deleteEmployeeEducation(employeeId, variables.id, variables.rowVersion)
        case "work": return deleteEmployeeWorkExperience(employeeId, variables.id, variables.rowVersion)
        case "eligibility": return deleteEmployeeEligibility(employeeId, variables.id, variables.rowVersion)
        case "license": return deleteEmployeeLicense(employeeId, variables.id, variables.rowVersion)
        case "training": return deleteEmployeeTraining(employeeId, variables.id, variables.rowVersion)
        case "skill": return deleteEmployeeSkill(employeeId, variables.id, variables.rowVersion)
        case "reference": return deleteEmployeeReference(employeeId, variables.id, variables.rowVersion)
      }
    })

  function openEditor(next: ProfileEditor) {
    setNotice("")
    setDeleting(null)
    deleteMutation.reset()
    setEditor(next)
  }

  function requestDelete(target: ProfileDeleteTarget) {
    setNotice("")
    setEditor(null)
    deleteMutation.reset()
    setDeleting(target)
  }

  async function confirmDelete() {
    if (!deleting) return
    const target = deleting
    try {
      await deleteMutation.mutateAsync(target)
      setDeleting(null)
      setNotice(`${target.label} removed.`)
    } catch {
      // Error surfaced inside ProfileDeleteDialog.
    }
  }

  function confirmArchive() {
    if (!employee) return
    setArchiveError("")
    archiveMutation.mutate(
      { id: employee.id, rowVersion: employee.rowVersion },
      {
        onSuccess: archived => {
          setArchiveOpen(false)
          setNotice(`Employee "${formatEmployeeName(archived)}" archived.`)
        },
        onError: error => setArchiveError(error.message),
      },
    )
  }

  if (employeeQuery.isPending) {
    return <div className="space-y-6" role="status" aria-label="Loading employee profile">
      <Skeleton className="h-5 w-64"/>
      <Card className="p-5">
        <div className="flex items-center gap-4">
          <Skeleton className="size-14 rounded-full"/>
          <div className="space-y-2">
            <Skeleton className="h-5 w-48"/>
            <Skeleton className="h-4 w-32"/>
            <Skeleton className="h-4 w-64"/>
          </div>
        </div>
      </Card>
      <Skeleton className="h-48 w-full rounded-xl"/>
    </div>
  }

  if (employeeQuery.isError || !employee) {
    return <div className="space-y-4">
      <Link to="/organization/employees"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft size={16} aria-hidden="true"/> Back to employees
      </Link>
      <Alert variant="destructive">
        {employeeQuery.error?.message ?? "Employee record could not be loaded."}
      </Alert>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => employeeQuery.refetch()}
          disabled={employeeQuery.isFetching}>
          Retry
        </Button>
        <Button type="button" variant="ghost" onClick={() => navigate("/organization/employees")}>
          Return to directory
        </Button>
      </div>
    </div>
  }

  const fullName = formatEmployeeName(employee)
  const identity = `${fullName} · ${employee.employeeNumber}`
  const canManageInScope = canManage && effectivePrivate
  const canEditProfile = canManageInScope && !employee.isArchived
  const subtitle = [employee.positionName, employee.departmentName].filter(Boolean).join(" · ")

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link to="/organization/employees"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft size={16} aria-hidden="true"/>
        <span>Organization / Employees / <span className="font-medium text-foreground">Employee Profile</span></span>
      </Link>
    </div>

    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {employee.profilePhoto ? (
            <img src={employee.profilePhoto} alt={`${fullName} profile photo`}
              className="size-14 shrink-0 rounded-full border border-border object-cover"/>
          ) : (
            <span aria-hidden="true"
              className="flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
              <UserRound size={24}/>
            </span>
          )}
          <div className="min-w-0 space-y-0.5">
            <h1 className="break-words text-xl font-semibold text-foreground">{fullName}</h1>
            <p className="font-mono text-sm text-muted-foreground">{employee.employeeNumber}</p>
            {subtitle && (
              <p className="break-words text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {employee.employmentStatusName && (
            <Badge variant={employee.isArchived ? "muted" : "success"}>
              {employee.employmentStatusName}
            </Badge>
          )}
          {employee.isArchived && <Badge variant="muted">Archived</Badge>}
          {canReadOnboarding && <Link className="text-sm underline"
            to={"/onboarding/employees?employee=" + employee.id}>Onboarding history</Link>}
          {canEditProfile && (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditMasterOpen(true)}>
                <Pencil size={14} aria-hidden="true"/> Edit
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={() => {
                setArchiveError("")
                setArchiveOpen(true)
              }}>
                <Archive size={14} aria-hidden="true"/> Archive
              </Button>
            </>
          )}
        </div>
      </div>
    </Card>

    {employee.isArchived && (
      <Alert variant="info" role="status">
        This employee record is archived and read-only.
      </Alert>
    )}
    {notice && <Alert variant="success" role="status">{notice}</Alert>}

    <div className="border-b border-border">
      <nav aria-label="Employee 201 sections" role="tablist" onKeyDown={handleTabKeys}
        className="-mb-px flex gap-1 overflow-x-auto">
        {visibleTabs.map(tab => {
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(tab.id)}
              className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                selected
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </nav>
    </div>

    <div role="tabpanel" aria-label={visibleTabs.find(t => t.id === activeTab)?.label}>
      {activeTab === "overview" && (
        <OverviewTab
          employee={employee}
          canReadPrivate={effectivePrivate}
          canReadDocuments={effectiveDocuments}
          onNavigateTab={selectTab}
        />
      )}

      {activeTab === "employment" && (
        <EmploymentTab
          employee={employee}
          canManage={canManageInScope}
          canReadHistory={effectiveHistory}
          onEditEmployee={() => setEditMasterOpen(true)}
          onChangeAssignment={() => setMovement("assignment")}
          onChangeEmploymentStatus={() => setMovement("status")}
        />
      )}

      {(activeTab === "personal" || activeTab === "family" || activeTab === "qualifications") && (
        profileQuery.isPending ? (
          <LoadingState className="p-0">Loading 201 profile records…</LoadingState>
        ) : profileQuery.isError ? (
          <div className="space-y-3">
            <Alert variant="destructive">{profileQuery.error.message}</Alert>
            <Button type="button" variant="outline" size="sm"
              onClick={() => profileQuery.refetch()}
              disabled={profileQuery.isFetching}>
              Retry
            </Button>
          </div>
        ) : profileQuery.data ? (
          activeTab === "personal" ? (
            <PersonalTab
              profile={profileQuery.data}
              canEdit={canEditProfile}
              onEdit={openEditor}
              onDelete={requestDelete}
            />
          ) : activeTab === "family" ? (
            <FamilyTab
              profile={profileQuery.data}
              canEdit={canEditProfile}
              onEdit={openEditor}
              onDelete={requestDelete}
            />
          ) : (
            <QualificationsTab
              profile={profileQuery.data}
              canEdit={canEditProfile}
              onEdit={openEditor}
              onDelete={requestDelete}
            />
          )
        ) : null
      )}

      {activeTab === "documents" && effectiveDocuments && (
        <EmployeeDocumentsSection
          employeeId={employee.id}
          canManage={canManageDocuments}
          canVerify={canVerifyDocuments}
          isArchived={employee.isArchived}
        />
      )}

      {activeTab === "requirements" && effectiveDocuments && (
        <RequirementsTab
          employeeId={employee.id}
          canManageRequirements={canManageDocumentRequirements}
          completeness={completeness}
          isPending={completenessQuery.isPending}
          error={completenessQuery.error?.message}
          onRetry={() => void completenessQuery.refetch()}
          onOpenDocuments={() => selectTab("documents")}
        />
      )}

      {activeTab === "contracts" && canReadContracts && (
        <EmployeeSourceRecordTabs employeeId={employee.id} companyId={sourceCompanyId} tab="contracts"/>
      )}

      {activeTab === "movements" && canReadMovements && (
        <EmployeeSourceRecordTabs employeeId={employee.id} companyId={sourceCompanyId} tab="movements"/>
      )}

      {activeTab === "performance" && canReadPerformance && sourceCompanyId && (
        <PerformanceHistoryPanel employee={employee.id} company={sourceCompanyId} />
      )}
      {activeTab === "benefits" && canReadBenefits && sourceCompanyId && (
        <EmployeeBenefitHistory key={sourceCompanyId + employee.id} employee={employee.id}
          company={sourceCompanyId} canReadDocuments={effectiveDocuments} />
      )}
      {activeTab === "overtime" && canReadOvertime && sourceCompanyId && (
        <EmployeeOvertimeHistory company={sourceCompanyId} employee={employee.id} documents={effectiveDocuments} />
      )}
      {activeTab === "attendance" && canReadAttendance && sourceCompanyId && (
        <EmployeeAttendanceHistory company={sourceCompanyId} employee={employee.id} />
      )}

      {activeTab === "relations" && canReadRelations && (
        <EmployeeSourceRecordTabs employeeId={employee.id} companyId={sourceCompanyId} tab="relations"/>
      )}
    </div>

    {editMasterOpen && (
      <EmployeeFormDialog
        key={employee.id}
        employee={employee}
        onClose={() => setEditMasterOpen(false)}
        onSaved={message => setNotice(message)}
      />
    )}

    {movement === "assignment" && (
      <EmployeeAssignmentChangeDialog
        employee={employee}
        onClose={() => setMovement(null)}
        onSaved={message => setNotice(message)}
      />
    )}

    {movement === "status" && (
      <EmployeeEmploymentStatusChangeDialog
        employee={employee}
        onClose={() => setMovement(null)}
        onSaved={message => setNotice(message)}
      />
    )}

    {archiveOpen && (
      <EmployeeArchiveDialog
        employee={employee}
        busy={archiveMutation.isPending}
        error={archiveError}
        onCancel={() => { setArchiveOpen(false); setArchiveError("") }}
        onConfirm={confirmArchive}
      />
    )}

    {editor && (
      <ProfileEditorDialog
        employeeId={employee.id}
        identity={identity}
        editor={editor}
        onClose={() => setEditor(null)}
        onSaved={message => { setEditor(null); setNotice(message) }}
      />
    )}

    {deleting && (
      <ProfileDeleteDialog
        identity={identity}
        deleting={deleting}
        busy={deleteMutation.isPending}
        error={deleteMutation.error?.message}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    )}
  </div>
}
