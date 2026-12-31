import { LoaderCircle } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** Neutral, announced loading message. Pass `rows` to reserve space with skeleton lines. */
export function LoadingState({ children, rows = 0, className }: {
  children: React.ReactNode
  rows?: number
  className?: string
}) {
  return <div role="status" data-slot="loading-state" className={cn(
    "space-y-3 rounded-none border-0 bg-transparent p-4 text-sm text-muted-foreground", className,
  )}>
    <p className="flex items-center gap-2">
      <LoaderCircle className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true"/>
      <span>{children}</span>
    </p>
    {Array.from({ length: rows }, (_, index) => <Skeleton key={index} className="h-9 w-full"/>)}
  </div>
}
