import { Pencil, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import type { Position } from "@/features/organization/positions/schemas/position-schema"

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

export default function PositionDetailsDialog({
  position,
  canManage,
  statusPending,
  actionError,
  onClose,
  onEdit,
  onToggleStatus,
  onRequestDelete,
}: {
  position: Position
  canManage: boolean
  statusPending: boolean
  actionError?: string
  onClose: () => void
  onEdit: () => void
  onToggleStatus: () => void
  onRequestDelete: () => void
}) {
  return <Dialog
    title={position.title}
    description={position.code ? `Position code ${position.code}` : "Position details"}
    onClose={onClose}
    size="lg"
  >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={position.isActive ? "success" : "muted"}>
          {position.isActive ? "Active" : "Inactive"}
        </Badge>
        {position.code && <Badge variant="outline">{position.code}</Badge>}
        {position.jobLevel && <Badge variant="info">{position.jobLevel}</Badge>}
        {position.jobClassification && <Badge variant="outline">{position.jobClassification}</Badge>}
      </div>

      {actionError && <Alert variant="destructive">{actionError}</Alert>}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Description</h3>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
          {position.description || "No description provided."}
        </p>
      </section>

      <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
        <DetailItem label="Job level">{position.jobLevel || "Not set"}</DetailItem>
        <DetailItem label="Job classification">{position.jobClassification || "Not set"}</DetailItem>
        <DetailItem label="Department assignments">
          {position.activeAssignmentCount} active of {position.departmentAssignmentCount} total
        </DetailItem>
        <DetailItem label="Employees">
          {position.activeEmployeeCount} active of {position.employeeCount} employee records
        </DetailItem>
        <DetailItem label="Created">{formatDate(position.createdAtUtc)}</DetailItem>
        <DetailItem label="Last updated">{formatDate(position.updatedAtUtc)}</DetailItem>
      </dl>

      {canManage && <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="button" onClick={onEdit}>
          <Pencil size={14} aria-hidden="true"/> Edit position
        </Button>
        <Button
          type="button"
          variant={position.isActive ? "destructive" : "outline"}
          disabled={statusPending}
          onClick={onToggleStatus}
        >
          {position.isActive
            ? <><PowerOff size={14} aria-hidden="true"/> {statusPending ? "Deactivating…" : "Deactivate"}</>
            : <><Power size={14} aria-hidden="true"/> {statusPending ? "Activating…" : "Activate"}</>}
        </Button>
        <Button type="button" variant="destructive" onClick={onRequestDelete}>
          <Trash2 size={14} aria-hidden="true"/> Delete position
        </Button>
      </div>}

      {!canManage && <Alert variant="info" role="status">
        You have read-only access to positions. Contact an administrator to make changes.
      </Alert>}
    </div>
  </Dialog>
}
