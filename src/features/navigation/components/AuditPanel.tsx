import { LoadingState } from "@/components/ui/loading-state"
import { useState, type FormEvent } from "react"
import { Filter, RotateCcw } from "lucide-react"
import { DirectorySurface } from "@/components/directory/DirectorySurface"
import { Badge } from "@/components/ui/badge"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Pagination } from "@/components/ui/pagination"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { useNavigationAudit } from "@/features/navigation/hooks/use-navigation"

type Filters = { entityType: string; action: string; search: string }

const emptyFilters: Filters = { entityType: "", action: "", search: "" }

const actionTone: Record<string, string> = {
  Created: "bg-success-subtle text-success-subtle-foreground",
  Updated: "bg-info-subtle text-info-subtle-foreground",
  Deleted: "bg-destructive-subtle text-destructive-subtle-foreground",
  Reordered: "bg-accent text-accent-foreground",
  Moved: "bg-warning-subtle text-warning-subtle-foreground",
}

export default function AuditPanel({ canAudit }: { canAudit: boolean }) {
  const [draft, setDraft] = useState<Filters>(emptyFilters)
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [page, setPage] = useState(1)
  const pageSize = 25
  const audit = useNavigationAudit({
    page,
    pageSize,
    entityType: filters.entityType || undefined,
    action: filters.action || undefined,
    search: filters.search || undefined,
  }, canAudit)

  if (!canAudit) return <Alert variant="destructive">You do not have permission to view the navigation audit history.</Alert>

  const applyFilters = (event: FormEvent) => {
    event.preventDefault()
    setPage(1)
    setFilters({ ...draft })
  }

  return <DirectorySurface title="Audit history"
    summary={audit.data ? `${audit.data.total} ${audit.data.total === 1 ? "change" : "changes"} recorded` : "Track navigation section and item changes."}
    toolbar={<form className="flex w-full flex-wrap items-end gap-2"
      onSubmit={applyFilters}>
      <FormField label="Entity type" htmlFor="audit-entity">
        <Select id="audit-entity" className="h-9" value={draft.entityType}
          onChange={event => setDraft(current => ({ ...current, entityType: event.target.value }))}>
          <option value="">All entities</option>
          <option value="MenuSection">Menu section</option>
          <option value="MenuItem">Menu item</option>
        </Select>
      </FormField>
      <FormField label="Action" htmlFor="audit-action">
        <Select id="audit-action" className="h-9" value={draft.action}
          onChange={event => setDraft(current => ({ ...current, action: event.target.value }))}>
          <option value="">All actions</option>
          {["Created", "Updated", "Deleted", "Reordered", "Moved"].map(action =>
            <option key={action} value={action}>{action}</option>)}
        </Select>
      </FormField>
      <FormField label="Search audit" htmlFor="audit-search">
        <SearchInput id="audit-search" label="Search audit" value={draft.search}
          placeholder="Code, label or correlation" onChange={value => setDraft(current => ({ ...current, search: value }))}
         />
      </FormField>
      <div className="flex flex-wrap gap-2">
        <Button type="submit"><Filter size={15} aria-hidden="true"/> Apply filters</Button>
        <Button type="button" variant="outline" onClick={() => {
          setDraft(emptyFilters); setFilters(emptyFilters); setPage(1)
        }}><RotateCcw size={15} aria-hidden="true"/> Reset</Button>
      </div>
    </form>}
    footer={audit.data && !audit.isError && <Pagination page={page} pageSize={pageSize} total={audit.data.total} onChange={setPage} />}>

    {audit.isPending ? <LoadingState rows={3} className="p-5 sm:p-6">Loading audit history…</LoadingState> :
      audit.isError ? <div className="space-y-3 p-5 sm:p-6">
        <Alert variant="destructive">{audit.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => audit.refetch()} disabled={audit.isFetching}>Retry</Button>
      </div> :
      !audit.data?.items.length ? <div className="p-5 sm:p-6"><EmptyState title="No audit records found."
        description="Try adjusting the filters or perform a navigation change." /></div> :
        <>
          <div aria-hidden="true" className="hidden grid-cols-[minmax(0,1fr)_7rem_12rem_minmax(0,1fr)] gap-4 bg-muted/40 px-6 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:grid">
            <span>Entity</span><span>Action</span><span>Performed at</span><span>Performed by</span>
          </div>
          <ul aria-label="Navigation changes" className="divide-y divide-border">
            {audit.data.items.map(entry => <li key={entry.id} className="grid min-w-0 gap-3 px-5 py-4 text-sm hover:bg-surface-hover sm:px-6 xl:grid-cols-[minmax(0,1fr)_7rem_12rem_minmax(0,1fr)] xl:items-start xl:gap-4">
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{entry.entityType}</p>
                <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{entry.entityId}</p>
              </div>
              <Badge variant="muted" className={cn("w-fit", actionTone[entry.action])}>{entry.action}</Badge>
              <div>
                <span className="mb-1 block text-xs text-muted-foreground xl:sr-only">Performed at</span>
                <time dateTime={entry.performedAtUtc}>{new Date(entry.performedAtUtc).toLocaleString()}</time>
              </div>
              <div className="min-w-0 break-all">
                <span className="mb-1 block text-xs text-muted-foreground xl:sr-only">Performed by</span>
                {entry.performedByUserId || "Not recorded"}
              </div>
              {(entry.oldValues || entry.newValues || entry.correlationId) && <details className="min-w-0 xl:col-span-4">
                <summary className="w-fit cursor-pointer rounded-sm text-xs font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Details</summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {entry.oldValues && <div className="min-w-0"><p className="text-xs font-medium text-muted-foreground">Before</p>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-muted p-2 text-xs">{entry.oldValues}</pre></div>}
                  {entry.newValues && <div className="min-w-0"><p className="text-xs font-medium text-muted-foreground">After</p>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-muted p-2 text-xs">{entry.newValues}</pre></div>}
                </div>
                {entry.correlationId && <p className="mt-2 break-all text-xs text-muted-foreground">Correlation: {entry.correlationId}</p>}
              </details>}
            </li>)}
          </ul>
        </>}
  </DirectorySurface>
}
