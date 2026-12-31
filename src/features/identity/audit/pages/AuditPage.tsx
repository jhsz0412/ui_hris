import { LoadingState } from "@/components/ui/loading-state"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Eraser, SearchX, ScrollText, Settings2, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { getIdentityAudit } from "@/features/identity/audit/api/audit-api"
import DeleteAuditEntryDialog from "@/features/identity/audit/components/DeleteAuditEntryDialog"
import PurgeAuditDialog from "@/features/identity/audit/components/PurgeAuditDialog"
import RetentionSettingsDialog from "@/features/identity/audit/components/RetentionSettingsDialog"
import { identityPageSize } from "@/features/identity/directory"
import type { AuditEntry } from "@/features/identity/audit/schemas/audit-schema"

type OutcomeFilter = "all" | "Success" | "Failure"

const outcomeOptions: { value: OutcomeFilter; label: string }[] = [
  { value: "all", label: "All outcomes" },
  { value: "Success", label: "Success" },
  { value: "Failure", label: "Failure" },
]

export default function AuditPage() {
  const canManage = usePermission("identity.audit.manage")
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>("all")
  const [notice, setNotice] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<AuditEntry | null>(null)
  const [purgeOpen, setPurgeOpen] = useState(false)
  const [retentionOpen, setRetentionOpen] = useState(false)

  const audit = useQuery({
    queryKey: ["identity", "audit", "entries", page, identityPageSize, search],
    queryFn: ({ signal }) => getIdentityAudit(page, signal, search),
    retry: false,
  })

  const items = audit.data?.items ?? []
  const total = audit.data?.total ?? 0
  const term = search.trim().toLowerCase()
  const rows = items.filter(entry => {
    if (outcomeFilter !== "all" && entry.outcome !== outcomeFilter) return false
    if (!term) return true
    return [entry.eventType, entry.outcome, entry.reasonCode ?? "", entry.metadata ?? ""]
      .some(value => value.toLowerCase().includes(term))
  })
  const hasFilters = term !== "" || outcomeFilter !== "all"
  const filteredCountLabel = `Showing ${rows.length} of ${total} ${total === 1 ? "event" : "events"}`

  function changeSearch(value: string) {
    setSearch(value)
    setPage(1)
  }

  function clearFilters() {
    setSearch("")
    setOutcomeFilter("all")
    setPage(1)
  }

  return <div className="space-y-6">
    <PageHeader
      title="Identity audit log"
      description="Inspect authentication and administration events, and manage log retention."
      actions={canManage && <>
        <Button variant="outline" onClick={() => setRetentionOpen(true)}>
          <Settings2 size={15} aria-hidden="true"/> Retention settings
        </Button>
        <Button variant="destructive" onClick={() => setPurgeOpen(true)}>
          <Eraser size={15} aria-hidden="true"/> Clean up logs
        </Button>
      </>}
    />

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {!canManage && <Alert variant="info" role="status">
      You have read-only access to the audit log. Deleting logs and changing retention settings require audit management access.
    </Alert>}

    {audit.isPending ? <LoadingState className="p-0">Loading audit log…</LoadingState> :
      audit.isError ? <div className="space-y-3">
        <Alert variant="destructive">{audit.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => void audit.refetch()} disabled={audit.isFetching}>
          Retry
        </Button>
      </div> :
      <DirectorySurface title="Audit events" summary={filteredCountLabel}
        toolbar={<>
          <SearchInput id="audit-search" label="Search audit events" placeholder="Search audit events"
            value={search} onChange={changeSearch} className="w-full sm:w-64"/>
          <Select id="audit-outcome-filter" aria-label="Outcome" className="w-full sm:w-36"
            value={outcomeFilter} onChange={event => setOutcomeFilter(event.target.value as OutcomeFilter)}>
            {outcomeOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
          {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>Clear filters</Button>}
        </>}
        footer={<Pagination page={page} pageSize={identityPageSize} total={total} onChange={setPage}/> }
      >
        {rows.length > 0 ? <DirectoryRows rows={rows} label="Audit events" columns={[
          { key: "event", label: "Event", primary: true, cell: entry => <>
            <p className="font-semibold">{entry.eventType}</p>
            {entry.reasonCode && <p className="mt-1 text-muted-foreground">Reason: {entry.reasonCode}</p>}
            {(entry.actorUserId || entry.actorServiceAccountId || entry.targetUserId || entry.metadata) &&
              <details className="mt-2 text-xs text-muted-foreground">
                <summary className="w-fit cursor-pointer rounded-sm text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Event details for ${entry.eventType}`}>Event details</summary>
                <div className="mt-2 space-y-1">
                  {entry.actorUserId && <p>Actor: {entry.actorUserId}</p>}
                  {entry.actorServiceAccountId && <p>Service: {entry.actorServiceAccountId}</p>}
                  {entry.targetUserId && <p>Target: {entry.targetUserId}</p>}
                  {entry.metadata && <p className="whitespace-pre-wrap break-words font-mono">{entry.metadata}</p>}
                </div>
              </details>}
          </> },
          { key: "occurred", label: "Occurred", width: "13rem", cell: entry => <time dateTime={entry.occurredAtUtc}>{new Date(entry.occurredAtUtc).toLocaleString()}</time> },
          { key: "outcome", label: "Outcome", width: "7rem", cell: entry =>
            <DirectoryState active={entry.outcome !== "Failure"} activeLabel={entry.outcome} inactiveLabel={entry.outcome}/> },
          { key: "actions", label: "Actions", width: "4rem", actions: true, cell: entry => canManage &&
            <DirectoryActions label={entry.eventType} actions={[
              { label: "Delete event", ariaLabel: `Delete audit event ${entry.eventType}`, icon: <Trash2/>, destructive: true,
                onClick: () => setDeleteTarget(entry) },
            ]}/>
          },
        ]}/> : <div className="p-5 sm:p-6"><EmptyState
          icon={hasFilters ? <SearchX size={22} aria-hidden="true"/> : <ScrollText size={22} aria-hidden="true"/>}
          title={hasFilters ? "No matching results." : "No records yet."}
          description={hasFilters ? "Try adjusting your search or filters." : "No audit events recorded yet."}
          action={hasFilters ? <Button variant="outline" onClick={clearFilters}>Reset filters</Button> : undefined}
        /></div>}
      </DirectorySurface>}

    {deleteTarget && <DeleteAuditEntryDialog
      key={deleteTarget.id}
      entry={deleteTarget}
      onClose={() => setDeleteTarget(null)}
      onDeleted={message => {
        setDeleteTarget(null)
        setNotice(message)
      }}
    />}

    {purgeOpen && <PurgeAuditDialog
      onClose={() => setPurgeOpen(false)}
      onDone={message => {
        setPurgeOpen(false)
        setNotice(message)
      }}
    />}

    {retentionOpen && <RetentionSettingsDialog
      onClose={() => setRetentionOpen(false)}
      onSaved={message => {
        setRetentionOpen(false)
        setNotice(message)
      }}
    />}
  </div>
}
