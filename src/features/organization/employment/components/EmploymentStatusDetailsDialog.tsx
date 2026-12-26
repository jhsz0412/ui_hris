import { Pencil, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import type { EmploymentStatus } from "@/features/organization/employment/schemas/employment-schema"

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

export default function EmploymentStatusDetailsDialog({
  employmentStatus,
  statuses,
  canManage,
  statusPending,
  actionError,
  onClose,
  onEdit,
  onToggleStatus,
  onRequestDelete,
}: {
  employmentStatus: EmploymentStatus
  statuses: EmploymentStatus[]
  canManage: boolean
  statusPending: boolean
  actionError?: string
  onClose: () => void
  onEdit: () => void
  onToggleStatus: () => void
  onRequestDelete: () => void
}) {
  const allowedTargets = employmentStatus.allowedTransitionIds
    .map(id => statuses.find(status => status.id === id))
    .filter((status): status is EmploymentStatus => Boolean(status))

  return <Dialog
    title={employmentStatus.name}
    description={employmentStatus.code ? `Employment status code ${employmentStatus.code}` : "Employment status details"}
    onClose={onClose}
    size="lg"
  >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={employmentStatus.isActive ? "success" : "muted"}>
          {employmentStatus.isActive ? "Active" : "Inactive"}
        </Badge>
        {employmentStatus.code && <Badge variant="outline" className="font-mono">{employmentStatus.code}</Badge>}
        <Badge variant={employmentStatus.allowsAccess ? "info" : "muted"}>
          {employmentStatus.allowsAccess ? "Allows access" : "No access"}
        </Badge>
        <Badge variant="outline">Order {employmentStatus.sortOrder}</Badge>
      </div>

      {actionError && <Alert variant="destructive">{actionError}</Alert>}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Description</h3>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
          {employmentStatus.description || "No description provided."}
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Allowed transitions</h3>
        {allowedTargets.length
          ? <div className="flex flex-wrap gap-1.5">
            {allowedTargets.map(status =>
              <Badge key={status.id} variant="outline">
                {status.code} · {status.name}{status.isActive ? "" : " (inactive)"}
              </Badge>)}
          </div>
          : <p className="text-sm text-muted-foreground">No transitions configured.</p>}
      </section>

      <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
        <DetailItem label="Display order">{employmentStatus.sortOrder}</DetailItem>
        <DetailItem label="Employees">
          {employmentStatus.employeeCount} {employmentStatus.employeeCount === 1 ? "employee record" : "employee records"}
        </DetailItem>
        <DetailItem label="Created">{formatDate(employmentStatus.createdAtUtc)}</DetailItem>
        <DetailItem label="Last updated">{formatDate(employmentStatus.updatedAtUtc)}</DetailItem>
      </dl>

      {canManage && <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="button" onClick={onEdit}>
          <Pencil size={14} aria-hidden="true"/> Edit employment status
        </Button>
        <Button
          type="button"
          variant={employmentStatus.isActive ? "destructive" : "outline"}
          disabled={statusPending}
          onClick={onToggleStatus}
        >
          {employmentStatus.isActive
            ? <><PowerOff size={14} aria-hidden="true"/> {statusPending ? "Deactivating…" : "Deactivate"}</>
            : <><Power size={14} aria-hidden="true"/> {statusPending ? "Activating…" : "Activate"}</>}
        </Button>
        <Button type="button" variant="destructive" onClick={onRequestDelete}>
          <Trash2 size={14} aria-hidden="true"/> Delete employment status
        </Button>
      </div>}

      {!canManage && <Alert variant="info" role="status">
        You have read-only access to employment statuses. Contact an administrator to make changes.
      </Alert>}
    </div>
  </Dialog>
}
