import { useMemo, useState } from "react"
import { Archive, ContactRound, ExternalLink, Info, Pencil, Plus } from "lucide-react"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useDepartments } from "@/features/organization/departments/hooks/use-departments"
import { useEmploymentReferences } from "@/features/organization/employment/hooks/use-employment"
import EmployeeAssignmentChangeDialog from "@/features/organization/employees/components/EmployeeAssignmentChangeDialog"
import EmployeeEmploymentStatusChangeDialog from "@/features/organization/employees/components/EmployeeEmploymentStatusChangeDialog"
import EmployeeArchiveDialog from "@/features/organization/employees/components/EmployeeArchiveDialog"
import EmployeeDetailsDialog from "@/features/organization/employees/components/EmployeeDetailsDialog"
import EmployeeFormDialog from "@/features/organization/employees/components/EmployeeFormDialog"
import EmployeeProfileDialog from "@/features/organization/employees/components/EmployeeProfileDialog"
import {
  useArchiveEmployee,
  useEmployeeDirectory,
} from "@/features/organization/employees/hooks/use-employees"
import {
  formatEmployeeName,
  type Employee,
  type EmployeeDirectoryQuery,
} from "@/features/organization/employees/schemas/employee-schema"
import { usePositions } from "@/features/organization/positions/hooks/use-positions"

type ArchiveFilter = "active" | "all" | "archived"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

function employeeDetailLine(employee: Employee): string {
  return [
    employee.employeeNumber,
    employee.departmentName,
    employee.positionName,
    employee.employmentTypeName,
    employee.employmentStatusName,
    employee.supervisorName ? `Supervisor: ${employee.supervisorName}` : null,
    employee.workLocationName ? `Location: ${employee.workLocationName}` : null,
  ].filter(Boolean).join(" · ")
}

function initials(employee: Employee): string {
  const value = `${employee.firstName.trim().charAt(0)}${employee.lastName.trim().charAt(0)}`.toUpperCase()
  return value || "?"
}

export default function EmployeesPage() {
  const canManageEmployees = usePermission("employees.manage")
  const canReadPrivate = usePermission("employees.private")
  const canManage = canManageEmployees && canReadPrivate
  const canReadDepartments = usePermission("departments.read")
  const canReadPositions = usePermission("positions.read")
  const canReadEmployment = usePermission("employment.read")

  const departmentsQuery = useDepartments(canReadDepartments)
  const positionsQuery = usePositions(canReadPositions)
  const { types: employmentTypesQuery, statuses: employmentStatusesQuery } =
    useEmploymentReferences(canReadEmployment)

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [search, setSearch] = useState("")
  const [departmentFilter, setDepartmentFilter] = useState("")
  const [positionFilter, setPositionFilter] = useState("")
  const [employmentTypeFilter, setEmploymentTypeFilter] = useState("")
  const [employmentStatusFilter, setEmploymentStatusFilter] = useState("")
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>("active")

  const [formDialog, setFormDialog] = useState<{ employee?: Employee } | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [profileEmployee, setProfileEmployee] = useState<Employee | null>(null)
  const [movement, setMovement] = useState<{ employee: Employee; kind: "assignment" | "status" } | null>(null)
  const [pendingArchive, setPendingArchive] = useState<Employee | null>(null)

  const [notice, setNotice] = useState("")
  const [actionError, setActionError] = useState("")
  const [archiveError, setArchiveError] = useState("")

  const query = useMemo<EmployeeDirectoryQuery>(() => ({
    page,
    pageSize,
    search: search.trim() || undefined,
    departmentId: departmentFilter || undefined,
    positionId: positionFilter || undefined,
    employmentTypeId: employmentTypeFilter || undefined,
    employmentStatusId: employmentStatusFilter || undefined,
    includeArchived: archiveFilter === "all",
    archivedOnly: archiveFilter === "archived",
  }), [
    page, pageSize, search, departmentFilter, positionFilter,
    employmentTypeFilter, employmentStatusFilter, archiveFilter,
  ])

  const directoryQuery = useEmployeeDirectory(query)
  const archiveMutation = useArchiveEmployee()

  const employees = directoryQuery.data?.items ?? []
  const total = directoryQuery.data?.total ?? 0
  const hasFilters = Boolean(
    search.trim() || departmentFilter || positionFilter || employmentTypeFilter ||
    employmentStatusFilter || archiveFilter !== "active",
  )
  const showControls = total > 0 || hasFilters

  function clearFeedback() {
    setNotice("")
    setActionError("")
  }

  function changeSearch(value: string) {
    setSearch(value)
    setPage(1)
  }

  function openCreate() {
    clearFeedback()
    setFormDialog({})
  }

  function openEdit(employee: Employee) {
    clearFeedback()
    setDetailsId(null)
    setFormDialog({ employee })
  }

  function openDetails(employee: Employee) {
    clearFeedback()
    setDetailsId(employee.id)
  }

  function openProfile(employee: Employee) {
    clearFeedback()
    setDetailsId(null)
    setProfileEmployee(employee)
  }

  function requestArchive(employee: Employee) {
    clearFeedback()
    setDetailsId(null)
    setArchiveError("")
    setPendingArchive(employee)
  }

  function confirmArchive() {
    if (!pendingArchive) return
    const target = pendingArchive
    setArchiveError("")
    archiveMutation.mutate(
      { id: target.id, rowVersion: target.rowVersion },
      {
        onSuccess: archived => {
          setPendingArchive(null)
          setDetailsId(null)
          setNotice(`Employee "${formatEmployeeName(archived)}" archived.`)
          if (employees.length === 1 && page > 1) setPage(page - 1)
        },
        onError: error => setArchiveError(error.message),
      },
    )
  }

  return <div className="space-y-6">
    <PageHeader
      title="Employees"
      description="Manage employee master records, assignments, personal details and the employee directory."
      actions={canManage && <Button type="button" onClick={openCreate}>
        <Plus size={16} aria-hidden="true"/> New employee
      </Button>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {directoryQuery.isPending ? <p role="status">Loading employees…</p> :
      directoryQuery.isError && !directoryQuery.data ? <div className="space-y-3">
        <Alert variant="destructive">{directoryQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => directoryQuery.refetch()}
          disabled={directoryQuery.isFetching}>Retry</Button>
      </div> :
      <>
        {directoryQuery.isError && !directoryQuery.isFetching && (
          <Alert variant="destructive" role="alert">{directoryQuery.error.message}</Alert>
        )}

        {total > 0 && <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
          <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
            {total} {total === 1 ? "employee" : "employees"}
          </span>
        </div>}

        {showControls && <div className="flex flex-wrap items-center gap-2">
          <SearchInput className="w-full max-w-xs" label="Search employees"
            placeholder="Search employee number or name"
            value={search} onChange={changeSearch} inputClassName="h-8"/>
          {canReadDepartments && (
            <Select aria-label="Filter by department" className="w-44"
              value={departmentFilter}
              onChange={event => { setDepartmentFilter(event.target.value); setPage(1) }}>
              <option value="">All departments</option>
              {(departmentsQuery.data ?? []).map(department => (
                <option key={department.id} value={department.id}>
                  {department.code ? `${department.code} · ` : ""}{department.name}
                  {department.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </Select>
          )}
          {canReadPositions && (
            <Select aria-label="Filter by position" className="w-44"
              value={positionFilter}
              onChange={event => { setPositionFilter(event.target.value); setPage(1) }}>
              <option value="">All positions</option>
              {(positionsQuery.data ?? []).map(position => (
                <option key={position.id} value={position.id}>
                  {position.code ? `${position.code} · ` : ""}{position.title}
                  {position.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </Select>
          )}
          {canReadEmployment && (
            <Select aria-label="Filter by employment type" className="w-44"
              value={employmentTypeFilter}
              onChange={event => { setEmploymentTypeFilter(event.target.value); setPage(1) }}>
              <option value="">All employment types</option>
              {(employmentTypesQuery.data ?? []).map(type => (
                <option key={type.id} value={type.id}>
                  {type.code ? `${type.code} · ` : ""}{type.name}
                  {type.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </Select>
          )}
          {canReadEmployment && (
            <Select aria-label="Filter by employment status" className="w-44"
              value={employmentStatusFilter}
              onChange={event => { setEmploymentStatusFilter(event.target.value); setPage(1) }}>
              <option value="">All employment statuses</option>
              {(employmentStatusesQuery.data ?? []).map(status => (
                <option key={status.id} value={status.id}>
                  {status.code ? `${status.code} · ` : ""}{status.name}
                  {status.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </Select>
          )}
          <Select aria-label="Filter by archive status" className="w-40"
            value={archiveFilter}
            onChange={event => { setArchiveFilter(event.target.value as ArchiveFilter); setPage(1) }}>
            <option value="active">Active records</option>
            <option value="all">All records</option>
            <option value="archived">Archived only</option>
          </Select>
          <Select aria-label="Rows per page" className="w-32"
            value={String(pageSize)}
            onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }}>
            {PAGE_SIZE_OPTIONS.map(size => (
              <option key={size} value={size}>{size} per page</option>
            ))}
          </Select>
        </div>}

        {total === 0 && !hasFilters && <EmptyState
          icon={<ContactRound size={20} aria-hidden="true"/>}
          title="No employees yet."
          description="Register the first employee to start building the employee master directory."
          action={canManage && <Button type="button" onClick={openCreate}>
            <Plus size={16} aria-hidden="true"/> New employee
          </Button>}
        />}

        {total === 0 && hasFilters && <EmptyState
          title="No matching results."
          description="Try adjusting your search terms or filters."
        />}

        {employees.length > 0 && <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {employees.map(employee => {
            const name = formatEmployeeName(employee)
            return <li key={employee.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {employee.profilePhoto ? (
                  <img src={employee.profilePhoto} alt="" className="size-9 shrink-0 rounded-full border border-border object-cover"/>
                ) : (
                  <span aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                    {initials(employee)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="font-mono text-[11px]">{employee.employeeNumber}</Badge>
                    <Link to={`/organization/employees/${employee.id}`}
                      className="break-words rounded-sm text-left font-medium text-foreground hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {name}
                    </Link>
                    {employee.isArchived && <Badge variant="muted">Archived</Badge>}
                  </div>
                  <p className="mt-1 break-words text-sm text-muted-foreground">
                    {employeeDetailLine(employee)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <Link to={`/organization/employees/${employee.id}`}
                  className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Open profile for ${name}`} title="Open 201 profile">
                  <ExternalLink size={14} aria-hidden="true"/>
                </Link>
                <Button type="button" variant="ghost" size="icon-xs"
                  className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  aria-label={`View details for ${name}`} title="Quick details"
                  onClick={() => openDetails(employee)}>
                  <Info size={14} aria-hidden="true"/>
                </Button>
                {canManage && !employee.isArchived && <>
                  <Button type="button" variant="ghost" size="icon-xs"
                    className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    aria-label={`Edit ${name}`} title="Edit employee"
                    onClick={() => openEdit(employee)}>
                    <Pencil size={14} aria-hidden="true"/>
                  </Button>
                  <Button type="button" variant="ghost" size="icon-xs"
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`Archive ${name}`} title="Archive employee"
                    onClick={() => requestArchive(employee)}>
                    <Archive size={14} aria-hidden="true"/>
                  </Button>
                </>}
              </div>
            </li>
          })}
        </ul>}

        {total > 0 && <Pagination page={page} pageSize={pageSize} total={total}
          onChange={nextPage => setPage(nextPage)}/>}
      </>}

    {formDialog && <EmployeeFormDialog
      key={formDialog.employee?.id ?? "new"}
      employee={formDialog.employee}
      onClose={() => setFormDialog(null)}
      onSaved={message => { clearFeedback(); setNotice(message) }}
    />}

    {detailsId && !movement && <EmployeeDetailsDialog
      key={detailsId}
      employeeId={detailsId}
      canManage={canManage}
      onClose={() => setDetailsId(null)}
      onEdit={openEdit}
      onRequestArchive={requestArchive}
      onChangeAssignment={employee => setMovement({ employee, kind: "assignment" })}
      onChangeEmploymentStatus={employee => setMovement({ employee, kind: "status" })}
      onOpenProfile={openProfile}
    />}

    {profileEmployee && <EmployeeProfileDialog
      key={profileEmployee.id}
      employee={profileEmployee}
      canManage={canManage}
      onClose={() => setProfileEmployee(null)}
    />}

    {movement?.kind === "assignment" && <EmployeeAssignmentChangeDialog
      employee={movement.employee} onClose={() => setMovement(null)}
      onSaved={message => { clearFeedback(); setNotice(message) }}
    />}
    {movement?.kind === "status" && <EmployeeEmploymentStatusChangeDialog
      employee={movement.employee} onClose={() => setMovement(null)}
      onSaved={message => { clearFeedback(); setNotice(message) }}
    />}

    {pendingArchive && <EmployeeArchiveDialog
      employee={pendingArchive}
      busy={archiveMutation.isPending}
      error={archiveError}
      onCancel={() => { setPendingArchive(null); setArchiveError("") }}
      onConfirm={confirmArchive}
    />}
  </div>
}
