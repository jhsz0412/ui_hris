import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { getIdentityAudit } from "@/features/identity/audit/api/audit-api"
import { identityPageSize } from "@/features/identity/directory"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { SearchInput } from "@/components/ui/search-input"

export default function AuditPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const audit = useQuery({
    queryKey: ["identity", "audit", page, identityPageSize, search],
    queryFn: ({ signal }) => getIdentityAudit(page, signal, search),
    retry: false,
  })

  return <div className="space-y-6">
    <PageHeader title="Identity audit log" />
    {audit.isPending ? <p role="status">Loading audit log…</p> :
      audit.isError ? <div className="space-y-3">
        <Alert variant="destructive">{audit.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => audit.refetch()} disabled={audit.isFetching}>Retry</Button>
      </div> :
      <>
        <SearchInput label="Search audit events" placeholder="Filter by event type" value={search}
          onChange={value => { setPage(1); setSearch(value) }}/>
        {audit.data.items.length > 0 && <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {audit.data.items.map(entry => <li key={entry.id} className="space-y-1 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-foreground">{entry.eventType}</span>
              <span className={entry.outcome === "Failure" ? "font-medium text-destructive" : "text-muted-foreground"}>
                {entry.outcome} · {new Date(entry.occurredAtUtc).toLocaleString()}
              </span>
            </div>
            {(entry.targetUserId || entry.actorUserId || entry.actorServiceAccountId || entry.reasonCode) && (
              <p className="text-xs text-muted-foreground">
                {entry.actorUserId ? `Actor: ${entry.actorUserId} · ` : ""}
                {entry.actorServiceAccountId ? `Service: ${entry.actorServiceAccountId} · ` : ""}
                {entry.targetUserId ? `Target: ${entry.targetUserId} · ` : ""}
                {entry.reasonCode ?? ""}
              </p>
            )}
          </li>)}
        </ul>}
        {!audit.data.items.length && <EmptyState
          title={search ? "No matching results." : "No records yet."}
          description={search ? "Try adjusting your search terms." : "No audit events recorded yet."}
        />}
        <Pagination page={page} pageSize={identityPageSize} total={audit.data.total} onChange={setPage} />
      </>}
  </div>
}
