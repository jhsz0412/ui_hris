import { useState, type FormEvent } from "react"
import { Filter, RotateCcw } from "lucide-react"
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

  return <div className="space-y-5">
    <div>
      <h2 className="text-xl font-semibold text-foreground">Audit history</h2>
      <p className="text-sm text-muted-foreground">Append-only history of navigation section and item changes.</p>
    </div>

    <form className="grid gap-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:grid-cols-4 sm:items-end"
      onSubmit={applyFilters}>
      <FormField label="Entity type" htmlFor="audit-entity">
        <Select id="audit-entity" value={draft.entityType}
          onChange={event => setDraft(current => ({ ...current, entityType: event.target.value }))}>
          <option value="">All entities</option>
          <option value="MenuSection">Menu section</option>
          <option value="MenuItem">Menu item</option>
        </Select>
      </FormField>
      <FormField label="Action" htmlFor="audit-action">
        <Select id="audit-action" value={draft.action}
          onChange={event => setDraft(current => ({ ...current, action: event.target.value }))}>
          <option value="">All actions</option>
          {["Created", "Updated", "Deleted", "Reordered", "Moved"].map(action =>
            <option key={action} value={action}>{action}</option>)}
        </Select>
      </FormField>
      <FormField label="Search audit" htmlFor="audit-search">
        <SearchInput id="audit-search" label="Search audit" value={draft.search}
          placeholder="Code, label or correlation" onChange={value => setDraft(current => ({ ...current, search: value }))}
          inputClassName="h-8"/>
      </FormField>
      <div className="flex flex-wrap gap-2">
        <Button type="submit"><Filter size={15} aria-hidden="true"/> Apply filters</Button>
        <Button type="button" variant="outline" onClick={() => {
          setDraft(emptyFilters); setFilters(emptyFilters); setPage(1)
        }}><RotateCcw size={15} aria-hidden="true"/> Reset</Button>
      </div>
    </form>

    {audit.isPending ? <p role="status">Loading audit history…</p> :
      audit.isError ? <div className="space-y-3">
        <Alert variant="destructive">{audit.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => audit.refetch()} disabled={audit.isFetching}>Retry</Button>
      </div> :
      !audit.data?.items.length ? <EmptyState title="No audit records found."
        description="Try adjusting the filters or perform a navigation change." /> :
        <>
          <ul className="space-y-2">
            {audit.data.items.map(entry => <li key={entry.id} className="rounded-xl border border-border bg-card p-3.5 text-sm shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium",
                  actionTone[entry.action] ?? "bg-muted text-muted-foreground")}>{entry.action}</span>
                <span className="font-medium text-foreground">{entry.entityType}</span>
                <span className="truncate font-mono text-[11px] text-muted-foreground/70">{entry.entityId}</span>
                <span className="ml-auto text-xs text-muted-foreground">{new Date(entry.performedAtUtc).toLocaleString()}</span>
              </div>
              {entry.performedByUserId && <p className="mt-1 text-xs text-muted-foreground">By {entry.performedByUserId}</p>}
              {(entry.oldValues || entry.newValues || entry.correlationId) && <details className="mt-2">
                <summary className="cursor-pointer text-xs font-medium text-primary">Details</summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {entry.oldValues && <div><p className="text-xs font-medium text-muted-foreground">Before</p>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-muted p-2 text-xs">{entry.oldValues}</pre></div>}
                  {entry.newValues && <div><p className="text-xs font-medium text-muted-foreground">After</p>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-muted p-2 text-xs">{entry.newValues}</pre></div>}
                </div>
                {entry.correlationId && <p className="mt-1.5 text-xs text-muted-foreground">Correlation: {entry.correlationId}</p>}
              </details>}
            </li>)}
          </ul>
          <Pagination page={page} pageSize={pageSize} total={audit.data.total} onChange={setPage} />
        </>}
  </div>
}
