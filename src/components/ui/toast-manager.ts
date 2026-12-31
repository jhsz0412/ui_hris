import { Toast } from "@base-ui/react/toast"

export const toastManager = Toast.createToastManager()

/** Transient confirmation of a completed action. Keep errors inline, next to what failed. */
export const toast = {
  success: (title: string) => toastManager.add({ title, type: "success" }),
  info: (title: string) => toastManager.add({ title, type: "info" }),
}
