import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CircleCheck, CircleX, Clock, Eraser, SearchX, ScrollText, Settings2, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField, Label } from "@/components/ui/form-field"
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

function StatCard({ label, value, icon }: {
  label: string
  value: number
  icon: React.ReactNode
}) {
  return <Card>
    <CardContent className="flex items-center justify-between gap-4 p-5">
      <div>
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      </div>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground" aria-hidden="true">
        {icon}
      </span>
    </CardContent>
  </Card>
}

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
  const successCount = items.filter(entry => entry.outcome !== "Failure").length
  const failureCount = items.filter(entry => entry.outcome === "Failure").length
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

    {audit.isPending ? <p role="status">Loading audit log…</p> :
      audit.isError ? <div className="space-y-3">
        <Alert variant="destructive">{audit.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => void audit.refetch()} disabled={audit.isFetching}>
          Retry
        </Button>
      </div> :
      <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total events" value={total} icon={<ScrollText size={18}/>}/>
          <StatCard label="Success on this page" value={successCount} icon={<CircleCheck size={18}/>}/>
          <StatCard label="Failures on this page" value={failureCount} icon={<CircleX size={18}/>}/>
          <StatCard label="Events on this page" value={items.length} icon={<Clock size={18}/>}/>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_12rem_auto] lg:items-end">
              <div className="space-y-1">
                <Label htmlFor="audit-search">Search audit events</Label>
                <SearchInput
                  id="audit-search"
                  label="Search audit events"
                  placeholder="Filter by event type, outcome, or metadata"
                  value={search}
                  onChange={changeSearch}
                  inputClassName="h-8"
                />
              </div>
              <FormField label="Outcome" htmlFor="audit-outcome-filter">
                <Select
                  id="audit-outcome-filter"
                  value={outcomeFilter}
                  onChange={event => setOutcomeFilter(event.target.value as OutcomeFilter)}
                >
                  {outcomeOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </Select>
              </FormField>
              <Button
                type="button"
                variant="ghost"
                onClick={clearFilters}
                disabled={!hasFilters}
                className="justify-self-start lg:justify-self-end"
              >
                Clear filters
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground">Audit events</h2>
            <p className="text-sm text-muted-foreground" aria-live="polite">{filteredCountLabel}</p>
          </div>
        </div>

        {rows.length > 0 ? <ul className="space-y-3" aria-label="Audit events">
          {rows.map(entry => <li key={entry.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="break-words font-semibold text-foreground">{entry.eventType}</p>
                  <Badge variant={entry.outcome === "Failure" ? "destructive" : "success"}>{entry.outcome}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{new Date(entry.occurredAtUtc).toLocaleString()}</p>
                {(entry.actorUserId || entry.actorServiceAccountId || entry.targetUserId || entry.reasonCode || entry.metadata) && (
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="break-words">
                      {entry.actorUserId ? `Actor: ${entry.actorUserId}` : ""}
                      {entry.actorServiceAccountId ? `${entry.actorUserId ? " · " : ""}Service: ${entry.actorServiceAccountId}` : ""}
                      {entry.targetUserId ? `${entry.actorUserId || entry.actorServiceAccountId ? " · " : ""}Target: ${entry.targetUserId}` : ""}
                      {entry.reasonCode ? `${entry.actorUserId || entry.actorServiceAccountId || entry.targetUserId ? " · " : ""}Reason: ${entry.reasonCode}` : ""}
                    </p>
                    {entry.metadata && <p className="break-words font-mono">{entry.metadata}</p>}
                  </div>
                )}
              </div>

              {canManage && <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  aria-label={`Delete audit event ${entry.eventType}`}
                  onClick={() => setDeleteTarget(entry)}
                >
                  <Trash2 size={14} aria-hidden="true"/> Delete
                </Button>
              </div>}
            </div>
          </li>)}
        </ul> : <EmptyState
          icon={hasFilters ? <SearchX size={22} aria-hidden="true"/> : <ScrollText size={22} aria-hidden="true"/>}
          title={hasFilters ? "No matching results." : "No records yet."}
          description={hasFilters ? "Try adjusting your search or filters." : "No audit events recorded yet."}
          action={hasFilters ? <Button variant="outline" onClick={clearFilters}>Reset filters</Button> : undefined}
        />}
        <Pagination page={page} pageSize={identityPageSize} total={total} onChange={setPage} />
      </>}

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
