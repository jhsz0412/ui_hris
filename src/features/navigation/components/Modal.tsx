import type { ReactNode } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const sizes = {
  sm: "max-w-md",
  md: "max-w-2xl",
  lg: "max-w-3xl",
}

export default function Modal({ title, onClose, children, size = "md" }: {
  title: string
  onClose: () => void
  children: ReactNode
  size?: keyof typeof sizes
}) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]">
    <div role="dialog" aria-modal="true" aria-label={title}
      className={cn("flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl", sizes[size])}>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}>
          <X/>
        </Button>
      </div>
      <div className="overflow-y-auto p-5">{children}</div>
    </div>
  </div>
}
