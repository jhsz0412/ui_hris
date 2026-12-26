import { Pencil, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import type { DepartmentPosition } from "@/features/organization/positions/schemas/department-position-schema"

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

export default function DepartmentAssignmentDetailsDialog({
  assignment,
  canManage,
  statusPending,
  actionError,
  onClose,
  onEdit,
  onToggleStatus,
  onRequestDelete,
}: {
  assignment: DepartmentPosition
  canManage: boolean
  statusPending: boolean
  actionError?: string
  onClose: () => void
  onEdit: () => void
  onToggleStatus: () => void
  onRequestDelete: () => void
}) {
  const codes = [assignment.departmentCode, assignment.positionCode].filter(Boolean).join(" · ")

  return <Dialog
    title={`${assignment.positionTitle} · ${assignment.departmentName}`}
    description={codes ? `Assignment codes ${codes}` : "Department assignment details"}
    onClose={onClose}
    size="lg"
  >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={assignment.isActive ? "success" : "muted"}>
          {assignment.isActive ? "Active" : "Inactive"}
        </Badge>
        {assignment.departmentCode && <Badge variant="outline">{assignment.departmentCode}</Badge>}
        {assignment.positionCode && <Badge variant="outline">{assignment.positionCode}</Badge>}
      </div>

      {actionError && <Alert variant="destructive">{actionError}</Alert>}

      <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
        <DetailItem label="Department">{assignment.departmentName || "—"}</DetailItem>
        <DetailItem label="Position">{assignment.positionTitle || "—"}</DetailItem>
        <DetailItem label="Authorized headcount">
          {assignment.authorizedHeadcount == null ? "Not set (no limit)" : assignment.authorizedHeadcount}
        </DetailItem>
        <DetailItem label="Active employees">{assignment.activeEmployeeCount}</DetailItem>
        <DetailItem label="Employee records">{assignment.totalEmployeeCount}</DetailItem>
        <DetailItem label="Created">{formatDate(assignment.createdAtUtc)}</DetailItem>
        <DetailItem label="Last updated">{formatDate(assignment.updatedAtUtc)}</DetailItem>
      </dl>

      {canManage && <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="button" onClick={onEdit}>
          <Pencil size={14} aria-hidden="true"/> Edit assignment
        </Button>
        <Button
          type="button"
          variant={assignment.isActive ? "destructive" : "outline"}
          disabled={statusPending}
          onClick={onToggleStatus}
        >
          {assignment.isActive
            ? <><PowerOff size={14} aria-hidden="true"/> {statusPending ? "Deactivating…" : "Deactivate"}</>
            : <><Power size={14} aria-hidden="true"/> {statusPending ? "Activating…" : "Activate"}</>}
        </Button>
        <Button type="button" variant="destructive" onClick={onRequestDelete}>
          <Trash2 size={14} aria-hidden="true"/> Delete assignment
        </Button>
      </div>}

      {!canManage && <Alert variant="info" role="status">
        You have read-only access to department assignments. Contact an administrator to make changes.
      </Alert>}
    </div>
  </Dialog>
}
