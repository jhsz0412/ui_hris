import { DialogActions } from "@/components/ui/dialog-actions"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { useDeleteAuditEntry } from "@/features/identity/audit/hooks/use-audit"
import type { AuditEntry } from "@/features/identity/audit/schemas/audit-schema"

export default function DeleteAuditEntryDialog({ entry, onClose, onDeleted }: {
  entry: AuditEntry
  onClose: () => void
  onDeleted: (message: string) => void
}) {
  const remove = useDeleteAuditEntry()

  return <Dialog
    title="Delete audit event"
    description="This permanently removes one audit log record."
    onClose={() => { if (!remove.isPending) onClose() }}
    size="sm"
  >
    <div className="space-y-4">
      <Alert variant="warning" role="status" className="p-3">
        Deleting <span className="font-semibold">{entry.eventType}</span> from {new Date(entry.occurredAtUtc).toLocaleString()} cannot be undone.
      </Alert>
      <p className="text-sm text-muted-foreground">
        The audit log will record this deletion as a new event.
      </p>
      {remove.error && <Alert variant="destructive">{remove.error.message}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={remove.isPending}>Cancel</Button>
        <Button
          type="button"
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate(entry.id, { onSuccess: () => onDeleted("Audit event deleted.") })}
        >
          {remove.isPending ? "Deleting…" : "Delete event"}
        </Button>
      </DialogActions>
    </div>
  </Dialog>
}
