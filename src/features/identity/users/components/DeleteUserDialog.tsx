import { DialogActions } from "@/components/ui/dialog-actions"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { useDeleteUser } from "@/features/identity/users/hooks/use-users"
import type { User } from "@/features/identity/users/schemas/user-schema"

export default function DeleteUserDialog({ user, onClose, onDeleted }: {
  user: User
  onClose: () => void
  onDeleted: () => void
}) {
  const remove = useDeleteUser()

  return <Dialog
    title="Delete user"
    description="This permanently removes the account and its sign-in data."
    onClose={() => { if (!remove.isPending) onClose() }}
    size="sm"
  >
    <div className="space-y-4">
      <Alert variant="warning" role="status" className="p-3">
        Deleting <span className="font-semibold">{user.username}</span> cannot be undone.
      </Alert>
      <p className="text-sm text-muted-foreground">
        The account's sessions, MFA methods, external logins and role grants are removed. The default administrator
        and accounts that own service accounts cannot be deleted.
      </p>
      {remove.error && <Alert variant="destructive">{remove.error.message}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={remove.isPending}>Cancel</Button>
        <Button
          type="button"
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate(user.id, { onSuccess: onDeleted })}
        >
          {remove.isPending ? "Deleting…" : "Delete user"}
        </Button>
      </DialogActions>
    </div>
  </Dialog>
}
