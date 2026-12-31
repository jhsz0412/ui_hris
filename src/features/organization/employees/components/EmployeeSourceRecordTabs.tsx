import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useQuery } from "@tanstack/react-query"
import { ArrowUpRight, FileText, History } from "lucide-react"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { contractsApi, type ContractAttachment } from "@/features/personnel-management/contracts-api"
import { movementsApi, type MovementAttachment } from "@/features/personnel-management/movements-api"
import { employeeRelationsOverviewApi } from "@/features/employee-relations/overview-api"

function SourceLink({ to, children }: { to: string; children: React.ReactNode }) {
  return <Link to={to}
    className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    {children}<ArrowUpRight size={14} aria-hidden="true"/>
  </Link>
}

function CompanyRequired() {
  return <Alert>Select one company to view source-owned records.</Alert>
}

type OwnedAttachment = ContractAttachment | MovementAttachment

function OwnedAttachmentList({
  attachments,
  isPending,
  error,
  onRetry,
}: {
  attachments?: OwnedAttachment[]
  isPending: boolean
  error?: string
  onRetry: () => void
}) {
  if (isPending) return <LoadingState className="p-0 text-xs">Loading source documents…</LoadingState>
  if (error) return <div className="space-y-2">
    <Alert variant="destructive">{error}</Alert>
    <Button type="button" variant="outline" size="xs" onClick={onRetry}>Retry source documents</Button>
  </div>
  if (!attachments?.length) return null
  return <ul aria-label="Source-owned documents" className="space-y-1.5 border-t border-border pt-2">
    {attachments.map(attachment => <li key={attachment.id}
      className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      <FileText size={13} aria-hidden="true"/>
      <span className="font-medium text-foreground">{attachment.fileName}</span>
      <span>{attachment.contentType}</span>
      <span>{attachment.fileSize.toLocaleString()} bytes</span>
      <time dateTime={attachment.uploadedAtUtc}>
        {new Date(attachment.uploadedAtUtc).toLocaleDateString()}
      </time>
    </li>)}
  </ul>
}

function ContractAttachments({ companyId, contractId }: { companyId: string; contractId: string }) {
  const query = useQuery({
    queryKey: ["employee-profile-contract-attachments", companyId, contractId],
    queryFn: ({ signal }) => contractsApi.attachments(companyId, contractId, signal),
    retry: false,
  })
  return <OwnedAttachmentList attachments={query.data} isPending={query.isPending}
    error={query.isError ? query.error.message : undefined} onRetry={() => void query.refetch()}/>
}

function MovementAttachments({ companyId, movementId }: { companyId: string; movementId: string }) {
  const query = useQuery({
    queryKey: ["employee-profile-movement-attachments", companyId, movementId],
    queryFn: ({ signal }) => movementsApi.attachments(companyId, movementId, signal),
    retry: false,
  })
  return <OwnedAttachmentList attachments={query.data} isPending={query.isPending}
    error={query.isError ? query.error.message : undefined} onRetry={() => void query.refetch()}/>
}

function ContractsTab({ employeeId, companyId }: { employeeId: string; companyId: string | null }) {
  const query = useQuery({
    queryKey: ["employee-profile-contracts", companyId, employeeId],
    queryFn: ({ signal }) => contractsApi.list(companyId!, { employeeId }, signal),
    enabled: Boolean(companyId),
    retry: false,
  })
  return <section className="space-y-4" aria-label="Employment contracts">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-sm font-semibold">Employment contracts</h2>
        <p className="text-xs text-muted-foreground">Records remain owned and managed by Personnel Management.</p>
      </div>
      <SourceLink to="/personnel/contracts">Open contract management</SourceLink>
    </div>
    {!companyId ? <CompanyRequired/> : query.isPending ? <LoadingState className="p-0">Loading contracts…</LoadingState>
      : query.isError ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} />
        : query.data?.length ? <ul className="space-y-2">{query.data.map(contract =>
          <li key={contract.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-card p-3">
            <div>
              <p className="font-medium">{contract.contractNumber} · {contract.contractTypeName}</p>
              <p className="text-sm text-muted-foreground">
                {contract.startDate} to {contract.endDate ?? "open"}{contract.jobTitle ? ` · ${contract.jobTitle}` : ""}
              </p>
            </div>
            <Badge variant={contract.status === "Active" ? "active" : "outline"}>{contract.status}</Badge>
            <div className="w-full">
              <ContractAttachments companyId={companyId} contractId={contract.id}/>
            </div>
          </li>)}</ul>
          : <EmptyState icon={<History size={18}/>} title="No contracts recorded"
            description="No source-owned employment contracts are available for this employee."/>}
  </section>
}

function MovementsTab({ employeeId, companyId }: { employeeId: string; companyId: string | null }) {
  const query = useQuery({
    queryKey: ["employee-profile-movements", companyId, employeeId],
    queryFn: ({ signal }) => movementsApi.list(companyId!, { employeeId }, signal),
    enabled: Boolean(companyId),
    retry: false,
  })
  return <section className="space-y-4" aria-label="Employee movements">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-sm font-semibold">Employee movements</h2>
        <p className="text-xs text-muted-foreground">Source-owned movement records and their original company context.</p>
      </div>
      <SourceLink to="/personnel/movements">Open movement management</SourceLink>
    </div>
    {!companyId ? <CompanyRequired/> : query.isPending ? <LoadingState className="p-0">Loading movements…</LoadingState>
      : query.isError ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} />
        : query.data?.length ? <ol className="space-y-2">{query.data.map(movement =>
          <li key={movement.id} className="space-y-1 rounded-lg border border-border bg-card p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-medium">{movement.movementNumber} · {movement.movementTypeName}</p>
              <Badge variant={movement.status === "Executed" ? "success" : "outline"}>{movement.status}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Effective {movement.effectiveDate} · {movement.companyName}
              {movement.isCrossCompany ? ` → ${movement.targetCompanyName}` : ""}
            </p>
            {movement.reason && <p className="text-sm">{movement.reason}</p>}
            <MovementAttachments companyId={companyId} movementId={movement.id}/>
          </li>)}</ol>
          : <EmptyState icon={<History size={18}/>} title="No movements recorded"
            description="No source-owned personnel movements are available for this employee."/>}
  </section>
}

function RelationsTab({ employeeId, companyId }: { employeeId: string; companyId: string | null }) {
  const query = useQuery({
    queryKey: ["employee-profile-relations-history", companyId, employeeId],
    queryFn: ({ signal }) => employeeRelationsOverviewApi.history(companyId!, employeeId, signal),
    enabled: Boolean(companyId),
    retry: false,
  })
  return <section className="space-y-4" aria-label="Employee Relations history">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-sm font-semibold">Authorized Employee Relations history</h2>
        <p className="text-xs text-muted-foreground">
          Confidential source records are not copied here; this view uses the existing authorized history projection.
        </p>
      </div>
      <SourceLink to="/employee-relations/case-history">Open case history</SourceLink>
    </div>
    {!companyId ? <CompanyRequired/> : query.isPending ? <LoadingState className="p-0">Loading case history…</LoadingState>
      : query.isError ? <ErrorState className="p-4" message={query.error.message} onRetry={() => void query.refetch()} />
        : query.data?.length ? <ol className="space-y-2">{query.data.map(event =>
          <li key={event.id} className="space-y-1 rounded-lg border border-border bg-card p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{event.caseNumber} · {event.eventType}</p>
              <time className="text-xs text-muted-foreground" dateTime={event.occurredAtUtc}>
                {new Date(event.occurredAtUtc).toLocaleString()}
              </time>
            </div>
            <p className="text-sm text-muted-foreground">{event.details}</p>
          </li>)}</ol>
          : <EmptyState icon={<History size={18}/>} title="No authorized relations history"
            description="No released Employee Relations timeline entries are available for this employee."/>}
  </section>
}

export default function EmployeeSourceRecordTabs({
  employeeId,
  companyId,
  tab,
}: {
  employeeId: string
  companyId: string | null
  tab: "contracts" | "movements" | "relations"
}) {
  if (tab === "contracts") return <ContractsTab employeeId={employeeId} companyId={companyId}/>
  if (tab === "movements") return <MovementsTab employeeId={employeeId} companyId={companyId}/>
  return <RelationsTab employeeId={employeeId} companyId={companyId}/>
}
