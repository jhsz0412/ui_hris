import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Pager } from "@/components/ui/pager"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "react-router-dom"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { myOvertimeApi, overtimeApi, requestStates } from "./overtime-api"
import { RequestDetails, RequestEditor } from "./OvertimeRequestDialog"

export default function OvertimeRequestsPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const writable = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const manage = usePermission("overtime.requests.manage")
  const review = usePermission("overtime.requests.review")
  return <div className="space-y-6">
    <PageHeader title="Overtime Requests" description="File overtime, review schedule context, and track requests." />
    {company ? <RequestsWorkspace key={`${company}:${generation}`} company={company} manage={manage && writable === company}
      review={review && writable === company} />
      : <Alert>Select one company to view its overtime requests.</Alert>}
  </div>
}

export function RequestsWorkspace({ company, manage, review = false, self = false }: {
  company: string; manage: boolean; review?: boolean; self?: boolean
}) {
  const client = useQueryClient()
  const service = self ? myOvertimeApi : overtimeApi
  const key = ["overtime", company, self ? "mine" : "requests"]
  const detailKey = ["overtime", company, self ? "my-request" : "request"]
  const [params] = useSearchParams()
  const [employee, setEmployee] = useState(self ? "" : params.get("employee") ?? "")
  const [from, setFrom] = useState(params.get("from") ?? "")
  const [to, setTo] = useState(params.get("to") ?? "")
  const [state, setState] = useState(params.get("state") ?? "")
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<string | null | undefined>(params.get("record") ?? undefined)
  const [editing, setEditing] = useState(false)
  const filters = new URLSearchParams({ offset: String(offset) })
  if (from) filters.set("from", from)
  if (to) filters.set("to", to)
  if (state) filters.set("state", state)
  if (employee) filters.set("employee", employee)
  const list = useQuery({ queryKey: [...key, filters.toString()], queryFn: ({ signal }) => service.requests(company, filters, signal),
    refetchInterval: query => query.state.data?.some(x => x.state === 1 || x.state === 2) ? 15000 : false })
  const detail = useQuery({ queryKey: [...detailKey, selected], enabled: !!selected,
    queryFn: ({ signal }) => service.request(company, selected!, signal),
    refetchInterval: query => !editing && (query.state.data?.state === 1 || query.state.data?.state === 2) ? 5000 : false })

  async function refresh(id: string) {
    await Promise.all([
      client.invalidateQueries({ queryKey: key }),
      client.invalidateQueries({ queryKey: [...detailKey, id] }),
    ])
    setSelected(id)
    setEditing(false)
  }

  return <>
    <DirectorySurface title="Requests" toolbar={<div className="flex flex-wrap items-end gap-3">
      <FormField label="From">
        <Input type="date" value={from} onChange={e => { setFrom(e.target.value); setOffset(0) }} />
      </FormField>
      <FormField label="To"><Input type="date" value={to} onChange={e => { setTo(e.target.value); setOffset(0) }} /></FormField>
      <FormField label="Status">
        <Select value={state} onChange={e => { setState(e.target.value); setOffset(0) }}>
        <option value="">All statuses</option>{requestStates.map((label, value) => <option key={label} value={value}>{label}</option>)}
      </Select>
      </FormField>
      {employee && <Button variant="outline" onClick={() => { setEmployee(""); setOffset(0) }}>Clear employment filter</Button>}
      {manage && <Button onClick={() => { setSelected(null); setEditing(true) }}>New request</Button>}
    </div>}>
      {list.error ? <ErrorState className="p-4" message={list.error.message} onRetry={() => void list.refetch()} />
        : list.isPending ? <LoadingState rows={3}>Loading overtime requests…</LoadingState>
          : list.data.length ? <DirectoryRows rows={list.data} label="Overtime requests" columns={[
            { key: "employee", primary: true, label: "Employment", cell: row => <>{row.employeeName} · {row.employeeNumber}</> },
            { key: "date", label: "Work date", cell: row => row.workDate },
            { key: "status", label: "Status", cell: row => requestStates[row.state] },
            { key: "minutes", label: "Requested minutes", cell: row => row.requestedMinutes },
            { key: "open", label: "Actions", actions: true, cell: row => <Button variant="outline"
              onClick={() => { setSelected(row.id); setEditing(false) }}>View request</Button> },
          ]} /> : <div className="p-4"><EmptyState title="No overtime requests." /></div>}
      {(offset > 0 || list.data?.length === 50) && <Pager className="border-t border-border p-4" canPrevious={offset > 0} canNext={list.data?.length === 50}
        onPrevious={() => setOffset(value => value - 50)} onNext={() => setOffset(value => value + 50)} />}
    </DirectorySurface>
    {selected !== undefined && <Dialog size="lg" title={editing ? "Overtime application" : "Overtime request"}
      onClose={() => { setSelected(undefined); setEditing(false) }}>
      {selected && detail.error ? <ErrorState className="p-4" message={detail.error.message} onRetry={() => void detail.refetch()} />
        : selected && detail.isPending ? <LoadingState className="p-0">Loading request…</LoadingState>
          : editing ? <RequestEditor company={company} request={selected ? detail.data : undefined} onSaved={refresh} self={self} />
            : detail.data && <RequestDetails company={company} request={detail.data} manage={manage} review={review}
              onEdit={() => setEditing(true)} onChanged={refresh} self={self} />}
    </Dialog>}
  </>
}
