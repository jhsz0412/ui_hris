import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** Previous/Next paging for APIs that do not return a total. Use Pagination when the total is known. */
export function Pager({ canPrevious, canNext, onPrevious, onNext, children, label = "Pagination", className }: {
  canPrevious: boolean
  canNext: boolean
  onPrevious: () => void
  onNext: () => void
  children?: React.ReactNode
  label?: string
  className?: string
}) {
  return <nav aria-label={label} className={cn("flex flex-wrap items-center justify-end gap-3 text-sm", className)}>
    {children && <span className="mr-auto text-muted-foreground tabular-nums" aria-live="polite">{children}</span>}
    <Button variant="outline" disabled={!canPrevious} onClick={onPrevious}><ChevronLeft aria-hidden="true"/>Previous</Button>
    <Button variant="outline" disabled={!canNext} onClick={onNext}>Next<ChevronRight aria-hidden="true"/></Button>
  </nav>
}
