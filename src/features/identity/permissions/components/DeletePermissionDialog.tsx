import { DialogActions } from "@/components/ui/dialog-actions"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { useDeletePermission } from "@/features/identity/permissions/hooks/use-permissions"
import type { Permission } from "@/features/identity/permissions/schemas/permission-schema"

export default function DeletePermissionDialog({ permission, onClose, onDeleted }: {
  permission: Permission
  onClose: () => void
  onDeleted: () => void
}) {
  const remove = useDeletePermission()

  return <Dialog
    title="Delete permission"
    description="This permanently removes the permission from the directory."
    onClose={() => { if (!remove.isPending) onClose() }}
    size="sm"
  >
    <div className="space-y-4">
      <Alert variant="warning" role="status" className="p-3">
        Deleting <code className="break-all font-mono font-semibold">{permission.code}</code> cannot be undone.
      </Alert>
      <p className="text-sm text-muted-foreground">
        Roles, service accounts, and navigation menus must no longer reference this permission. If any still do,
        the server will block deletion until those references are removed.
      </p>
      {remove.error && <Alert variant="destructive">{remove.error.message}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={remove.isPending}>Cancel</Button>
        <Button
          type="button"
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate(permission.id, { onSuccess: onDeleted })}
        >
          {remove.isPending ? "Deleting…" : "Delete permission"}
        </Button>
      </DialogActions>
    </div>
  </Dialog>
}
