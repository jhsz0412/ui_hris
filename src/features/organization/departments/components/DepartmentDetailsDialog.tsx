import { Pencil, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import type { Department } from "@/features/organization/departments/schemas/department-schema"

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

export default function DepartmentDetailsDialog({
  department,
  canManage,
  statusPending,
  actionError,
  onClose,
  onEdit,
  onToggleStatus,
  onRequestDelete,
}: {
  department: Department
  canManage: boolean
  statusPending: boolean
  actionError?: string
  onClose: () => void
  onEdit: () => void
  onToggleStatus: () => void
  onRequestDelete: () => void
}) {
  return <Dialog
    title={department.name}
    description={department.code ? `Department code ${department.code}` : "Department details"}
    onClose={onClose}
    size="lg"
  >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={department.isActive ? "success" : "muted"}>
          {department.isActive ? "Active" : "Inactive"}
        </Badge>
        {department.code && <Badge variant="outline">{department.code}</Badge>}
        {department.parentDepartmentName && (
          <Badge variant="info">Reports to {department.parentDepartmentName}</Badge>
        )}
      </div>

      {actionError && <Alert variant="destructive">{actionError}</Alert>}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Description</h3>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
          {department.description || "No description provided."}
        </p>
      </section>

      <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
        <DetailItem label="Parent department">
          {department.parentDepartmentName || "None (top level)"}
        </DetailItem>
        <DetailItem label="Department head">
          {department.departmentHeadName || "Not assigned"}
        </DetailItem>
        <DetailItem label="Sort order">{department.sortOrder}</DetailItem>
        <DetailItem label="Employees">
          {department.employeeCount} active {department.employeeCount === 1 ? "employee" : "employees"}
        </DetailItem>
        <DetailItem label="Child departments">
          {department.childDepartmentCount} {department.childDepartmentCount === 1 ? "department" : "departments"}
        </DetailItem>
        <DetailItem label="Created">{formatDate(department.createdAtUtc)}</DetailItem>
        <DetailItem label="Last updated">{formatDate(department.updatedAtUtc)}</DetailItem>
      </dl>

      {canManage && <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="button" onClick={onEdit}>
          <Pencil size={14} aria-hidden="true"/> Edit department
        </Button>
        <Button
          type="button"
          variant={department.isActive ? "destructive" : "outline"}
          disabled={statusPending}
          onClick={onToggleStatus}
        >
          {department.isActive
            ? <><PowerOff size={14} aria-hidden="true"/> {statusPending ? "Deactivating…" : "Deactivate"}</>
            : <><Power size={14} aria-hidden="true"/> {statusPending ? "Activating…" : "Activate"}</>}
        </Button>
        <Button type="button" variant="destructive" onClick={onRequestDelete}>
          <Trash2 size={14} aria-hidden="true"/> Delete department
        </Button>
      </div>}

      {!canManage && <Alert variant="info" role="status">
        You have read-only access to departments. Contact an administrator to make changes.
      </Alert>}
    </div>
  </Dialog>
}
