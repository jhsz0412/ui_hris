import { DialogActions } from "@/components/ui/dialog-actions"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { useDeleteRole } from "@/features/identity/roles/hooks/use-roles"
import type { Role } from "@/features/identity/roles/schemas/role-schema"

export default function DeleteRoleDialog({ role, onClose, onDeleted }: {
  role: Role
  onClose: () => void
  onDeleted: () => void
}) {
  const remove = useDeleteRole()

  return <Dialog
    title="Delete role"
    description="This permanently removes the role and its permission assignments."
    onClose={() => { if (!remove.isPending) onClose() }}
    size="sm"
  >
    <div className="space-y-4">
      <Alert variant="warning" role="status" className="p-3">
        Deleting <span className="font-semibold">{role.name}</span> cannot be undone.
      </Alert>
      <p className="text-sm text-muted-foreground">
        Remove this role from all users before deleting it. The server will block deletion while the role is still
        assigned to a user.
      </p>
      {remove.error && <Alert variant="destructive">{remove.error.message}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={remove.isPending}>Cancel</Button>
        <Button
          type="button"
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate(role.id, { onSuccess: onDeleted })}
        >
          {remove.isPending ? "Deleting…" : "Delete role"}
        </Button>
      </DialogActions>
    </div>
  </Dialog>
}
