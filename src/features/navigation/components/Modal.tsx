import type { ReactNode } from "react"
import Dialog from "@/components/ui/dialog"

export default function Modal({ title, onClose, children, size = "md" }: {
  title: string
  onClose: () => void
  children: ReactNode
  size?: "sm" | "md" | "lg"
}) {
  return <Dialog title={title} onClose={onClose} size={size}>{children}</Dialog>
}
