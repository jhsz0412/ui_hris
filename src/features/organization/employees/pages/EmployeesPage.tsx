import { useMemo, useState } from "react"
import { Archive, ContactRound, Pencil, Plus, SlidersHorizontal } from "lucide-react"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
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
  const [showFilters, setShowFilters] = useState(false)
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
  const advancedFilterCount = [positionFilter, employmentTypeFilter, employmentStatusFilter].filter(Boolean).length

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

        <DirectorySurface title="Employee directory" summary={`${total} ${total === 1 ? "employee" : "employees"}`}
          toolbar={<>
            <SearchInput className="w-full sm:w-64" label="Search employees" placeholder="Search employee number, name or biometrics ID"
              value={search} onChange={changeSearch} inputClassName="h-9"/>
            {canReadDepartments && <Select aria-label="Filter by department" className="h-9 w-full sm:w-44"
              value={departmentFilter} onChange={event => { setDepartmentFilter(event.target.value); setPage(1) }}>
              <option value="">All departments</option>
              {(departmentsQuery.data ?? []).map(department => <option key={department.id} value={department.id}>
                {department.code ? `${department.code} · ` : ""}{department.name}{department.isActive ? "" : " (inactive)"}
              </option>)}
            </Select>}
            <Select aria-label="Filter by archive status" className="h-9 w-full sm:w-40" value={archiveFilter}
              onChange={event => { setArchiveFilter(event.target.value as ArchiveFilter); setPage(1) }}>
              <option value="active">Active records</option><option value="all">All records</option><option value="archived">Archived only</option>
            </Select>
            {(canReadPositions || canReadEmployment) && <Button variant="outline" className="h-9" aria-expanded={showFilters}
              aria-controls="employee-more-filters" onClick={() => setShowFilters(value => !value)}>
              <SlidersHorizontal size={16} aria-hidden="true"/> More filters{advancedFilterCount > 0 && ` (${advancedFilterCount})`}
            </Button>}
            {hasFilters && <Button variant="ghost" className="h-9" onClick={() => {
              setSearch(""); setDepartmentFilter(""); setPositionFilter(""); setEmploymentTypeFilter(""); setEmploymentStatusFilter(""); setArchiveFilter("active"); setPage(1)
            }}>Clear filters</Button>}
          </>}
          footer={<div className="flex flex-wrap items-center justify-between gap-3">
            <Select aria-label="Rows per page" className="w-32" value={String(pageSize)}
              onChange={event => { setPageSize(Number(event.target.value)); setPage(1) }}>
              {PAGE_SIZE_OPTIONS.map(size => <option key={size} value={size}>{size} per page</option>)}
            </Select>
            {total > 0 && <Pagination page={page} pageSize={pageSize} total={total} onChange={setPage}/>}
          </div>}>
          {showFilters && <div id="employee-more-filters" className="grid gap-3 border-b border-border bg-muted/20 px-5 py-4 sm:grid-cols-2 sm:px-6 xl:grid-cols-3">
            {canReadPositions && <Select aria-label="Filter by position" className="h-9"
              value={positionFilter} onChange={event => { setPositionFilter(event.target.value); setPage(1) }}>
              <option value="">All positions</option>
              {(positionsQuery.data ?? []).map(position => <option key={position.id} value={position.id}>
                {position.code ? `${position.code} · ` : ""}{position.title}{position.isActive ? "" : " (inactive)"}
              </option>)}
            </Select>}
            {canReadEmployment && <Select aria-label="Filter by employment type" className="h-9"
              value={employmentTypeFilter} onChange={event => { setEmploymentTypeFilter(event.target.value); setPage(1) }}>
              <option value="">All employment types</option>
              {(employmentTypesQuery.data ?? []).map(type => <option key={type.id} value={type.id}>
                {type.code ? `${type.code} · ` : ""}{type.name}{type.isActive ? "" : " (inactive)"}
              </option>)}
            </Select>}
            {canReadEmployment && <Select aria-label="Filter by employment status" className="h-9"
              value={employmentStatusFilter} onChange={event => { setEmploymentStatusFilter(event.target.value); setPage(1) }}>
              <option value="">All employment statuses</option>
              {(employmentStatusesQuery.data ?? []).map(status => <option key={status.id} value={status.id}>
                {status.code ? `${status.code} · ` : ""}{status.name}{status.isActive ? "" : " (inactive)"}
              </option>)}
            </Select>}
          </div>}
          {employees.length ? <DirectoryRows rows={employees} label="Employees" columns={[
            { key: "employee", label: "Employee", primary: true, cell: employee => <div className="flex min-w-0 items-center gap-3">
              {employee.profilePhoto
                ? <img src={employee.profilePhoto} alt="" className="size-9 shrink-0 rounded-full border border-border object-cover"/>
                : <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{initials(employee)}</span>}
              <div className="min-w-0">
                <Link to={`/organization/employees/${employee.id}`} title="Open employee profile"
                  className="rounded-sm font-semibold hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{formatEmployeeName(employee)}</Link>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">{employee.employeeNumber}</p>
                {employee.biometricsId && (
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">Biometrics {employee.biometricsId}</p>
                )}
                {employee.isArchived && <Badge variant="muted" className="mt-1">Archived</Badge>}
              </div>
            </div> },
            { key: "assignment", label: "Assignment", width: "minmax(0,1fr)", cell: employee => <>
              <p>{employee.positionName || "No position assigned"}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{employee.departmentName || "No department assigned"}</p>
            </> },
            { key: "employment", label: "Employment", width: "minmax(0,0.75fr)", cell: employee => <>
              <p>{employee.employmentTypeName || "Not specified"}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{employee.employmentStatusName || "No status assigned"}</p>
            </> },
            { key: "actions", label: "Actions", width: "5rem", actions: true, cell: employee => <DirectoryActions
              label={formatEmployeeName(employee)} onView={() => openDetails(employee)} actions={canManage && !employee.isArchived ? [
                { label: "Edit employee", ariaLabel: `Edit ${formatEmployeeName(employee)}`, icon: <Pencil/>, onClick: () => openEdit(employee) },
                { label: "Archive employee", ariaLabel: `Archive ${formatEmployeeName(employee)}`, icon: <Archive/>, destructive: true, onClick: () => requestArchive(employee) },
              ] : []}/> },
          ]}/> : <div className="p-5 sm:p-6"><EmptyState icon={<ContactRound size={20} aria-hidden="true"/>}
            title={hasFilters ? "No matching results." : "No employees yet."}
            description={hasFilters ? "Try adjusting your search terms or filters." : "Register the first employee to start building the employee master directory."}
            action={!hasFilters && canManage && <Button onClick={openCreate}><Plus size={16} aria-hidden="true"/> New employee</Button>}/></div>}
        </DirectorySurface>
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
