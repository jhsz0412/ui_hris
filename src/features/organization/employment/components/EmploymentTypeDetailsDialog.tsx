import { Pencil, Power, PowerOff, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import type { EmploymentType } from "@/features/organization/employment/schemas/employment-schema"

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

export default function EmploymentTypeDetailsDialog({
  employmentType,
  canManage,
  statusPending,
  actionError,
  onClose,
  onEdit,
  onToggleStatus,
  onRequestDelete,
}: {
  employmentType: EmploymentType
  canManage: boolean
  statusPending: boolean
  actionError?: string
  onClose: () => void
  onEdit: () => void
  onToggleStatus: () => void
  onRequestDelete: () => void
}) {
  return <Dialog
    title={employmentType.name}
    description={employmentType.code ? `Employment type code ${employmentType.code}` : "Employment type details"}
    onClose={onClose}
    size="lg"
  >
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={employmentType.isActive ? "success" : "muted"}>
          {employmentType.isActive ? "Active" : "Inactive"}
        </Badge>
        {employmentType.code && <Badge variant="outline" className="font-mono">{employmentType.code}</Badge>}
        <Badge variant="outline">Order {employmentType.sortOrder}</Badge>
      </div>

      {actionError && <Alert variant="destructive">{actionError}</Alert>}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">Description</h3>
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">
          {employmentType.description || "No description provided."}
        </p>
      </section>

      <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
        <DetailItem label="Display order">{employmentType.sortOrder}</DetailItem>
        <DetailItem label="Employees">
          {employmentType.activeEmployeeCount} active of {employmentType.employeeCount} employee records
        </DetailItem>
        <DetailItem label="Created">{formatDate(employmentType.createdAtUtc)}</DetailItem>
        <DetailItem label="Last updated">{formatDate(employmentType.updatedAtUtc)}</DetailItem>
      </dl>

      {canManage && <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button type="button" onClick={onEdit}>
          <Pencil size={14} aria-hidden="true"/> Edit employment type
        </Button>
        <Button
          type="button"
          variant={employmentType.isActive ? "destructive" : "outline"}
          disabled={statusPending}
          onClick={onToggleStatus}
        >
          {employmentType.isActive
            ? <><PowerOff size={14} aria-hidden="true"/> {statusPending ? "Deactivating…" : "Deactivate"}</>
            : <><Power size={14} aria-hidden="true"/> {statusPending ? "Activating…" : "Activate"}</>}
        </Button>
        <Button type="button" variant="destructive" onClick={onRequestDelete}>
          <Trash2 size={14} aria-hidden="true"/> Delete employment type
        </Button>
      </div>}

      {!canManage && <Alert variant="info" role="status">
        You have read-only access to employment types. Contact an administrator to make changes.
      </Alert>}
    </div>
  </Dialog>
}
