import { DialogActions } from "@/components/ui/dialog-actions"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import {
  formatEmployeeName,
  type Employee,
} from "@/features/organization/employees/schemas/employee-schema"

export default function EmployeeArchiveDialog({
  employee,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  employee: Employee
  busy: boolean
  error: string
  onCancel: () => void
  onConfirm: () => void
}) {
  const name = formatEmployeeName(employee)
  return <Dialog
    title="Archive employee"
    description="Archived employee records stay available as read-only history."
    onClose={() => { if (!busy) onCancel() }}
    size="sm"
  >
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Archive <span className="font-semibold text-foreground">{name}</span>
        {" "}({employee.employeeNumber})? Archived employees cannot be edited or assigned to new records.
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Archiving…" : "Archive employee"}
        </Button>
      </DialogActions>
    </div>
  </Dialog>
}
