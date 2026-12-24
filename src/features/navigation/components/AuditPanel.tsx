import { useState, type FormEvent } from "react"
import { Filter, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { useNavigationAudit } from "@/features/navigation/hooks/use-navigation"

type Filters = { entityType: string; action: string; search: string }

const emptyFilters: Filters = { entityType: "", action: "", search: "" }

const actionTone: Record<string, string> = {
  Created: "bg-teal-100 text-teal-800",
  Updated: "bg-sky-100 text-sky-800",
  Deleted: "bg-rose-100 text-rose-800",
  Reordered: "bg-violet-100 text-violet-800",
  Moved: "bg-amber-100 text-amber-800",
}

const selectClass = "h-8 w-full rounded-lg border border-input bg-white px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"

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

  if (!canAudit) return <p role="alert">You do not have permission to view the navigation audit history.</p>

  const applyFilters = (event: FormEvent) => {
    event.preventDefault()
    setPage(1)
    setFilters({ ...draft })
  }

  return <div className="space-y-5">
    <div>
      <h2 className="text-xl font-semibold">Audit history</h2>
      <p className="text-sm text-slate-600">Append-only history of navigation section and item changes.</p>
    </div>

    <form className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-4 sm:items-end"
      onSubmit={applyFilters}>
      <div>
        <label htmlFor="audit-entity">Entity type</label>
        <select id="audit-entity" value={draft.entityType} onChange={event => setDraft(current => ({ ...current, entityType: event.target.value }))}
          className={selectClass}>
          <option value="">All entities</option>
          <option value="MenuSection">Menu section</option>
          <option value="MenuItem">Menu item</option>
        </select>
      </div>
      <div>
        <label htmlFor="audit-action">Action</label>
        <select id="audit-action" value={draft.action} onChange={event => setDraft(current => ({ ...current, action: event.target.value }))}
          className={selectClass}>
          <option value="">All actions</option>
          {["Created", "Updated", "Deleted", "Reordered", "Moved"].map(action =>
            <option key={action} value={action}>{action}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="audit-search">Search audit</label>
        <Input id="audit-search" value={draft.search} placeholder="Code, label or correlation"
          onChange={event => setDraft(current => ({ ...current, search: event.target.value }))}/>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit"><Filter size={15}/> Apply filters</Button>
        <Button type="button" variant="outline" onClick={() => {
          setDraft(emptyFilters); setFilters(emptyFilters); setPage(1)
        }}><RotateCcw size={15}/> Reset</Button>
      </div>
    </form>

    {audit.isPending ? <p role="status">Loading audit history…</p> :
      audit.isError ? <div className="space-y-2">
        <p role="alert">{audit.error.message}</p>
        <Button type="button" variant="outline" onClick={() => audit.refetch()}>Retry</Button>
      </div> :
      !audit.data?.items.length ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
        <p role="status">No audit records found.</p>
      </div> :
        <>
          <ul className="space-y-2">
            {audit.data.items.map(entry => <li key={entry.id} className="rounded-xl border border-slate-200 bg-white p-3.5 text-sm shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium",
                  actionTone[entry.action] ?? "bg-slate-100 text-slate-700")}>{entry.action}</span>
                <span className="font-medium text-slate-800">{entry.entityType}</span>
                <span className="truncate font-mono text-[11px] text-slate-400">{entry.entityId}</span>
                <span className="ml-auto text-xs text-slate-500">{new Date(entry.performedAtUtc).toLocaleString()}</span>
              </div>
              {entry.performedByUserId && <p className="mt-1 text-xs text-slate-500">By {entry.performedByUserId}</p>}
              {(entry.oldValues || entry.newValues || entry.correlationId) && <details className="mt-2">
                <summary className="cursor-pointer text-xs font-medium text-teal-800">Details</summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {entry.oldValues && <div><p className="text-xs font-medium text-slate-500">Before</p>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-50 p-2 text-xs">{entry.oldValues}</pre></div>}
                  {entry.newValues && <div><p className="text-xs font-medium text-slate-500">After</p>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-slate-50 p-2 text-xs">{entry.newValues}</pre></div>}
                </div>
                {entry.correlationId && <p className="mt-1.5 text-xs text-slate-500">Correlation: {entry.correlationId}</p>}
              </details>}
            </li>)}
          </ul>
          <nav aria-label="Audit pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Previous</Button>
            <span>Page {page} · {audit.data.total} total</span>
            <Button type="button" variant="outline" disabled={page * pageSize >= audit.data.total}
              onClick={() => setPage(current => current + 1)}>Next</Button>
          </nav>
        </>}
  </div>
}
