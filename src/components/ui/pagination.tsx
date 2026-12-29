import { useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const visiblePageLimit = 7

function pageNumbers(page: number, last: number) {
  if (last <= visiblePageLimit) return Array.from({ length: last }, (_, index) => index + 1)
  if (page <= 4) return [1, 2, 3, 4, 5, "later", last]
  if (page >= last - 3) return [1, "earlier", last - 4, last - 3, last - 2, last - 1, last]
  return [1, "earlier", page - 1, page, page + 1, "later", last]
}

export function Pagination({ page, pageSize, total, onChange, label = "Pagination" }: {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
  label?: string
}) {
  const [destination, setDestination] = useState("")
  const size = Math.max(pageSize, 1)
  const lastPage = Math.max(1, Math.ceil(total / size))
  const firstRecord = (page - 1) * size + 1
  const lastRecord = Math.min(page * size, total)
  const inRange = firstRecord <= lastRecord
  const target = Number(destination)
  const validDestination = Number.isInteger(target) && target >= 1 && target <= lastPage

  function goTo(next: number) {
    setDestination("")
    if (page !== next) onChange(next)
  }

  if (total === 0 && page === 1) return null

  return <nav aria-label={label} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
    <p className="mr-auto text-muted-foreground tabular-nums" aria-live="polite">
      {inRange ? `Showing ${firstRecord.toLocaleString()}${firstRecord !== lastRecord ? `–${lastRecord.toLocaleString()}` : ""} of ${total.toLocaleString()}` : "No results on this page"}
      {inRange && lastPage > 1 && <span className="sr-only">. Page {page} of {lastPage}</span>}
    </p>
    {(lastPage > 1 || page > lastPage) && <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1">
        <Button size="icon-lg" variant="outline" aria-label="Previous" title="Previous page" disabled={page <= 1}
          onClick={() => goTo(Math.min(page - 1, lastPage))}>
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span aria-hidden="true" className="px-2 text-muted-foreground tabular-nums sm:hidden">
          {inRange ? `Page ${page} of ${lastPage}` : `${lastPage} ${lastPage === 1 ? "page" : "pages"}`}
        </span>
        <div className="hidden items-center gap-1 sm:flex">
          {pageNumbers(page, lastPage).map(number => typeof number === "number" ? (
            <Button key={number} variant={number === page ? "default" : "ghost"} className="h-9 min-w-9 px-2 tabular-nums"
              aria-label={`Page ${number}`} aria-current={number === page ? "page" : undefined}
              onClick={() => goTo(number)}>{number}</Button>
          ) : <span key={number} aria-hidden="true" className="px-1 text-muted-foreground">…</span>)}
        </div>
        <Button size="icon-lg" variant="outline" aria-label="Next" title="Next page" disabled={page >= lastPage}
          onClick={() => goTo(page + 1)}>
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      {lastPage > visiblePageLimit && <div className="flex items-center gap-1.5">
        <label className="flex items-center gap-1.5 text-sm font-normal text-muted-foreground">
          Go to page
          <Input type="number" min={1} max={lastPage} step={1} value={destination}
            aria-invalid={destination !== "" && !validDestination ? true : undefined} className="h-9 w-20 tabular-nums"
            onChange={event => setDestination(event.target.value)} onKeyDown={event => {
              if (event.key !== "Enter") return
              event.preventDefault()
              if (validDestination) goTo(target)
            }} />
        </label>
        <Button variant="outline" size="lg" aria-label="Go to selected page" disabled={!validDestination} onClick={() => goTo(target)}>Go</Button>
      </div>}
    </div>}
  </nav>
}
