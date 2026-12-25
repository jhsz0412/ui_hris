import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
}) {
  const pageCount = Math.max(1, Math.ceil(total / Math.max(pageSize, 1)))
  const disabledPrev = page <= 1
  const disabledNext = page >= pageCount

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <Button
        type="button"
        variant="outline"
        disabled={disabledPrev}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft size={14} aria-hidden="true" /> Previous
      </Button>
      <span className="text-muted-foreground" aria-live="polite">
        Page {page} &middot; {total} total
      </span>
      <Button
        type="button"
        variant="outline"
        disabled={disabledNext}
        onClick={() => onChange(page + 1)}
      >
        Next <ChevronRight size={14} aria-hidden="true" />
      </Button>
    </nav>
  )
}
