import { useMutation } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { changePasswordSchema } from "@/features/auth/schemas/change-password-schema"
import { signedOut, store } from "@/app/store/store"
import { Button } from "@/components/ui/button"
import { accounts } from "@/features/auth/api/accounts"
import { PasswordField } from "@/features/auth/components/PasswordField"
import { useAccount } from "@/features/auth/hooks/use-account"

export default function AccountPage() {
  const { data } = useAccount()
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(changePasswordSchema) })
  const change = useMutation({
    mutationFn: accounts.changePassword,
    onSuccess: () => { store.dispatch(signedOut("Password changed. Sign in with your new password.")) },
  })
  const error = errors.currentPassword?.message || errors.newPassword?.message || errors.confirm?.message || change.error?.message
  return <>
    <h1>My account</h1>
    <p className="mt-2 mb-7 text-slate-600">{data?.username} · {data?.roles.join(", ") || "No roles assigned"}</p>
    {data?.mustChangePassword && <p role="status">Change your password to unlock application access.</p>}
    <form className="space-y-5" onSubmit={handleSubmit(({ currentPassword, newPassword }) => change.mutate({currentPassword, newPassword}))}>
      <h2 className="text-xl font-semibold">Change password</h2>
      <PasswordField label="Current password" autoComplete="current-password" {...register("currentPassword")} />
      <PasswordField label="New password" autoComplete="new-password" {...register("newPassword")} />
      <PasswordField label="Confirm new password" autoComplete="new-password" {...register("confirm")} />
      <p className="text-sm text-slate-600">Use 12 to 256 characters. Saving signs you out on all devices.</p>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={change.isPending}>{change.isPending ? "Saving…" : "Save password"}</Button>
    </form>
  </>
}
