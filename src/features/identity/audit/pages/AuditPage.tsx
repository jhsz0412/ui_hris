import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getIdentityAudit } from "@/features/identity/audit/api/audit-api"
import { identityPageSize } from "@/features/identity/directory"

export default function AuditPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const audit = useQuery({
    queryKey: ["identity", "audit", page, identityPageSize, search],
    queryFn: ({ signal }) => getIdentityAudit(page, signal, search),
    retry: false,
  })

  return <div className="space-y-6">
    <h1>Identity audit log</h1>
    {audit.isPending ? <p role="status">Loading audit log…</p> :
      audit.isError ? <div className="space-y-3">
        <p role="alert">{audit.error.message}</p>
        <Button onClick={() => audit.refetch()} disabled={audit.isFetching}>Retry</Button>
      </div> :
      <>
        <div className="relative">
          <Search size={17} className="absolute left-3 top-3 text-slate-500" aria-hidden/>
          <Input className="h-10 pl-10" type="search" aria-label="Search audit events" placeholder="Filter by event type"
            value={search} onChange={e => { setPage(1); setSearch(e.target.value) }}/>
        </div>
        <ul className="divide-y divide-slate-200">
          {audit.data.items.map(entry => <li key={entry.id} className="space-y-1 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{entry.eventType}</span>
              <span className={entry.outcome === "Failure" ? "font-medium text-red-700" : "text-slate-600"}>
                {entry.outcome} · {new Date(entry.occurredAtUtc).toLocaleString()}
              </span>
            </div>
            {(entry.targetUserId || entry.actorUserId || entry.actorServiceAccountId || entry.reasonCode) && (
              <p className="text-xs text-slate-600">
                {entry.actorUserId ? `Actor: ${entry.actorUserId} · ` : ""}
                {entry.actorServiceAccountId ? `Service: ${entry.actorServiceAccountId} · ` : ""}
                {entry.targetUserId ? `Target: ${entry.targetUserId} · ` : ""}
                {entry.reasonCode ?? ""}
              </p>
            )}
          </li>)}
        </ul>
        {!audit.data.items.length && <p role="status">{search ? "No matching results." : "No records yet."}</p>}
        <nav aria-label="Audit pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</Button>
          <span>Page {page} · {audit.data.total} total</span>
          <Button variant="outline" disabled={page * identityPageSize >= audit.data.total} onClick={() => setPage(p => p + 1)}>Next</Button>
        </nav>
      </>}
  </div>
}
