import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useSearchParams } from "react-router-dom"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowRightLeft, Plus } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { requestStatus } from "@/features/approvals/inbox-api"
import { historyApi } from "@/features/performance/history-api"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { movementsApi, type EmployeeMovement, type MovementFilters, type MovementInput, type MovementOptions } from "./movements-api"

const nullable = (value: string) => value.trim() || null
const dateValue = (value: string | null | undefined) => value ?? ""
const errorText = (error: unknown) => error instanceof Error ? error.message : "The request failed."
const findChange = (item: EmployeeMovement | undefined, code: string) =>
  item?.changes.find(c => c.attributeCode === code)

function MovementForm({ companyId, item, initialOptions, handoff, onClose, onSaved }: {
  companyId: string
  item?: EmployeeMovement
  initialOptions: MovementOptions
  handoff?: { employeeId: string; resultId: string; periodName: string }
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<MovementInput>({
    movementNumber: item?.movementNumber ?? "",
    employeeId: item?.employeeId ?? handoff?.employeeId ?? "",
    movementTypeId: item?.movementTypeId ?? "",
    targetCompanyId: item?.targetCompanyId ?? companyId,
    effectiveDate: item?.effectiveDate ?? "",
    endDate: item?.endDate ?? null,
    reason: item?.reason ?? null,
    remarks: item?.remarks ?? null,
    targetDepartmentId: findChange(item, "Department")?.newValueId ?? null,
    targetPositionId: findChange(item, "Position")?.newValueId ?? null,
    targetEmploymentTypeId: findChange(item, "EmploymentType")?.newValueId ?? null,
    targetEmploymentStatusId: findChange(item, "EmploymentStatus")?.newValueId ?? null,
    targetReportsToEmployeeId: findChange(item, "ReportsToEmployee")?.newValueId ?? null,
    targetWorkLocationId: findChange(item, "WorkLocation")?.newValueId ?? null,
    targetRegularizationDate: findChange(item, "RegularizationDate")?.newValueText ?? null,
    rowVersion: item?.rowVersion,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const targetCompanyId = form.targetCompanyId || companyId
  const targetQuery = useQuery({
    queryKey: ["personnel-movements-target-options", companyId, targetCompanyId],
    queryFn: ({ signal }) => movementsApi.options(companyId, targetCompanyId, signal),
    initialData: targetCompanyId === initialOptions.targetCompanyId ? initialOptions : undefined,
  })
  const opts = targetQuery.data ?? initialOptions
  const employee = opts.employees.find(e => e.id === form.employeeId)
  const movementType = opts.movementTypes.find(t => t.id === form.movementTypeId)
  const typeCode = movementType?.code ?? ""
  const allowsCrossCompany = typeCode === "COMPANY-TRANSFER" || typeCode === "SECONDMENT"
  const isCrossCompany = targetCompanyId !== companyId

  const set = <K extends keyof MovementInput>(key: K, value: MovementInput[K]) =>
    setForm(previous => ({ ...previous, [key]: value }))

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!form.movementNumber.trim() || !form.employeeId || !form.movementTypeId || !form.effectiveDate) {
      return setError("Complete the required movement fields.")
    }
    if (form.endDate && form.endDate < form.effectiveDate) {
      return setError("End date must be on or after effective date.")
    }
    setBusy(true)
    setError("")
    try {
      await movementsApi.save(companyId, {
        ...form,
        movementNumber: form.movementNumber.trim(),
        targetCompanyId,
        reason: nullable(form.reason ?? ""),
        remarks: nullable([form.remarks, handoff && form.employeeId === handoff.employeeId
          ? "Performance evaluation reference " + handoff.resultId : ""].filter(Boolean).join("\n")),
      }, item?.id)
      onSaved()
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={item ? "Edit movement draft" : "New employee movement"} size="lg" onClose={() => { if (!busy) onClose() }}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Movement number" htmlFor="movement-number" required>
            <Input id="movement-number" required maxLength={50} disabled={busy} value={form.movementNumber}
              onChange={e => set("movementNumber", e.target.value)} />
          </FormField>
          <FormField label="Movement type" htmlFor="movement-type" required>
            <SearchableSelect id="movement-type" required disabled={busy} value={form.movementTypeId}
              onValueChange={nextValue => {
                const nextType = opts.movementTypes.find(t => t.id === nextValue)
                const nextCross = nextType?.code === "COMPANY-TRANSFER" || nextType?.code === "SECONDMENT"
                setForm(p => ({ ...p, movementTypeId: nextValue, targetCompanyId: nextCross ? p.targetCompanyId : companyId }))
              }}
              placeholder="Select movement type"
              options={opts.movementTypes.map(t => ({ value: t.id, label: `${t.name} (${t.code})` }))} />
          </FormField>
          <FormField label="Employee" htmlFor="movement-employee" required>
            <SearchableSelect id="movement-employee" required disabled={busy} value={form.employeeId}
              onValueChange={nextValue => set("employeeId", nextValue)} placeholder="Select employee"
              options={opts.employees.map(e => ({ value: e.id, label: `${e.employeeNumber} · ${e.name}` }))} />
          </FormField>
          <FormField label="Target company" htmlFor="target-company" required>
            <SearchableSelect id="target-company" disabled={busy || !allowsCrossCompany} value={targetCompanyId}
              onValueChange={nextValue => setForm(p => ({
                ...p,
                targetCompanyId: nextValue,
                targetDepartmentId: null,
                targetPositionId: null,
                targetEmploymentTypeId: null,
                targetEmploymentStatusId: null,
                targetReportsToEmployeeId: null,
                targetWorkLocationId: null,
              }))}
              options={opts.targetCompanies.map(c => ({ value: c.id, label: `${c.name} (${c.code})` }))} />
          </FormField>
          <FormField label="Effective date" htmlFor="effective-date" required>
            <Input id="effective-date" type="date" required disabled={busy} value={dateValue(form.effectiveDate)}
              onChange={e => set("effectiveDate", e.target.value)} />
          </FormField>
          <FormField label="End date (optional)" htmlFor="end-date">
            <Input id="end-date" type="date" disabled={busy} value={dateValue(form.endDate)}
              onChange={e => set("endDate", nullable(e.target.value))} />
          </FormField>
        </div>

        {employee && (
          <div className="rounded-md border border-border bg-[var(--muted)]/30 p-3 text-xs space-y-1">
            <div className="font-medium">Current Organization Assignment ({employee.companyName})</div>
            <div>Department: {employee.departmentName} · Position: {employee.positionName}</div>
            <div>Type: {employee.employmentTypeName} · Status: {employee.employmentStatusName}</div>
            <div>Supervisor: {employee.reportsToEmployeeName ?? "None"} · Location: {employee.workLocationName ?? "None"}</div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Proposed department" htmlFor="target-department" required={isCrossCompany}>
            <SearchableSelect id="target-department" required={isCrossCompany} disabled={busy} value={form.targetDepartmentId ?? ""}
              onValueChange={nextValue => set("targetDepartmentId", nullable(nextValue))} placeholder="No change"
              options={opts.departments.map(d => ({ value: d.id, label: d.name }))} />
          </FormField>
          <FormField label="Proposed position" htmlFor="target-position" required={isCrossCompany}>
            <SearchableSelect id="target-position" required={isCrossCompany} disabled={busy} value={form.targetPositionId ?? ""}
              onValueChange={nextValue => set("targetPositionId", nullable(nextValue))} placeholder="No change"
              options={opts.positions.map(p => ({ value: p.id, label: p.name }))} />
          </FormField>
          <FormField label="Proposed employment type" htmlFor="target-emp-type" required={isCrossCompany}>
            <SearchableSelect id="target-emp-type" required={isCrossCompany} disabled={busy} value={form.targetEmploymentTypeId ?? ""}
              onValueChange={nextValue => set("targetEmploymentTypeId", nullable(nextValue))} placeholder="No change"
              options={opts.employmentTypes.map(t => ({ value: t.id, label: t.name }))} />
          </FormField>
          <FormField label="Proposed employment status" htmlFor="target-emp-status" required={isCrossCompany}>
            <SearchableSelect id="target-emp-status" required={isCrossCompany} disabled={busy} value={form.targetEmploymentStatusId ?? ""}
              onValueChange={nextValue => set("targetEmploymentStatusId", nullable(nextValue))} placeholder="No change"
              options={opts.employmentStatuses.map(s => ({ value: s.id, label: s.name }))} />
          </FormField>
          <FormField label="Proposed supervisor" htmlFor="target-supervisor">
            <SearchableSelect id="target-supervisor" disabled={busy} value={form.targetReportsToEmployeeId ?? ""}
              onValueChange={nextValue => set("targetReportsToEmployeeId", nullable(nextValue))} placeholder="No change"
              options={opts.supervisors.map(s => ({ value: s.id, label: `${s.employeeNumber} · ${s.name}` }))} />
          </FormField>
          <FormField label="Proposed work location" htmlFor="target-location">
            <SearchableSelect id="target-location" disabled={busy} value={form.targetWorkLocationId ?? ""}
              onValueChange={nextValue => set("targetWorkLocationId", nullable(nextValue))} placeholder="No change"
              options={opts.workLocations.map(l => ({ value: l.id, label: l.name }))} />
          </FormField>
          <FormField label="Regularization date" htmlFor="target-reg-date">
            <Input id="target-reg-date" type="date" disabled={busy || isCrossCompany} value={dateValue(form.targetRegularizationDate)}
              onChange={e => set("targetRegularizationDate", nullable(e.target.value))} />
          </FormField>
          <FormField label="Reason" htmlFor="movement-reason">
            <Input id="movement-reason" maxLength={500} disabled={busy} value={form.reason ?? ""}
              onChange={e => set("reason", nullable(e.target.value))} />
          </FormField>
        </div>

        <FormField label="Remarks" htmlFor="movement-remarks">
          <Input id="movement-remarks" maxLength={2000} disabled={busy} value={form.remarks ?? ""}
            onChange={e => set("remarks", nullable(e.target.value))} />
        </FormField>

        {error && <Alert variant="destructive">{error}</Alert>}
        <DialogActions>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving..." : item ? "Save draft" : "Create draft"}</Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function MovementDetails({ companyId, item, canManage, onClose, onEdit, onChanged }: {
  companyId: string
  item: EmployeeMovement
  canManage: boolean
  onClose: () => void
  onEdit: () => void
  onChanged: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const detailQuery = useQuery({
    queryKey: ["personnel-movement-detail", companyId, item.id],
    queryFn: ({ signal }) => movementsApi.get(companyId, item.id, signal),
    initialData: item,
  })
  const attachmentsQuery = useQuery({
    queryKey: ["personnel-movement-attachments", companyId, item.id],
    queryFn: ({ signal }) => movementsApi.attachments(companyId, item.id, signal),
  })
  const current = detailQuery.data ?? item
  const approvalQuery = useQuery({
    queryKey: ["personnel-movement-approval", companyId, item.id, current.approvalRequestId],
    enabled: Boolean(current.approvalRequestId || current.status !== "Draft"),
    queryFn: ({ signal }) => movementsApi.approval(companyId, item.id, signal),
    retry: false,
  })

  async function cancelMovement() {
    setBusy(true); setError("")
    try { await movementsApi.cancel(companyId, current); onChanged(); onClose() }
    catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }

  async function submitMovement() {
    setBusy(true); setError("")
    try {
      await movementsApi.submit(companyId, current)
      await detailQuery.refetch()
      await approvalQuery.refetch()
      onChanged()
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }

  async function retryExecution() {
    setBusy(true); setError("")
    try {
      await movementsApi.retryExecution(companyId, current)
      await detailQuery.refetch()
      onChanged()
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }

  async function upload(file: File | undefined) {
    if (!file) return
    setBusy(true); setError(""); setUploadProgress(0)
    try {
      await movementsApi.uploadAttachment(companyId, current, file, setUploadProgress)
      await detailQuery.refetch()
      await attachmentsQuery.refetch()
      onChanged()
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false); setUploadProgress(null) }
  }

  async function removeAttachment(attachmentId: string) {
    setBusy(true); setError("")
    try {
      await movementsApi.removeAttachment(companyId, current, attachmentId)
      await detailQuery.refetch()
      await attachmentsQuery.refetch()
      onChanged()
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }

  return (
    <Dialog title={current.movementNumber} size="lg" onClose={() => { if (!busy) onClose() }}>
      <div className="space-y-4 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><div className="text-xs text-[var(--muted-foreground)]">Employee</div><div>{current.employeeName} ({current.employeeNumber})</div></div>
          <div><div className="text-xs text-[var(--muted-foreground)]">Movement Type</div><div>{current.movementTypeName} ({current.movementTypeCode})</div></div>
          <div><div className="text-xs text-[var(--muted-foreground)]">Status</div><div>{current.status} (v{current.version})</div></div>
          <div><div className="text-xs text-[var(--muted-foreground)]">Effective Date</div><div>{current.effectiveDate}{current.endDate ? ` to ${current.endDate}` : ""}</div></div>
          <div><div className="text-xs text-[var(--muted-foreground)]">Actual Execution Date</div><div>{current.executedDate ? `${current.executedDate}${current.executedAtUtc ? ` (${new Date(current.executedAtUtc).toLocaleString()})` : ""}` : "Not executed"}</div></div>
          <div><div className="text-xs text-[var(--muted-foreground)]">Source Company</div><div>{current.companyName}</div></div>
          <div><div className="text-xs text-[var(--muted-foreground)]">Target Company</div><div>{current.targetCompanyName}{current.isCrossCompany ? " (Cross-company)" : ""}</div></div>
        </div>
        {current.failureReason && <Alert variant="destructive">Execution failed: {current.failureReason}</Alert>}
        {current.destinationSetupRequired && (
          <Alert>{current.destinationSetupNotes ?? "Destination company setup review required."}</Alert>
        )}
        {current.reason && <div><div className="text-xs text-[var(--muted-foreground)]">Reason</div><div>{current.reason}</div></div>}
        {current.remarks && <div><div className="text-xs text-[var(--muted-foreground)]">Remarks</div><div>{current.remarks}</div></div>}
        {approvalQuery.data && (
          <div className="space-y-1 rounded-md border border-border p-3 text-xs">
            <div className="font-medium">
              Approval Progress · {requestStatus[approvalQuery.data.request.status as keyof typeof requestStatus] ?? "Pending"}
            </div>
            <ul className="space-y-0.5">
              {approvalQuery.data.levels?.map(l => (
                <li key={l.number}>{l.number}. {l.name}: {l.status} ({l.approvedTasks}/{l.totalTasks})</li>
              ))}
            </ul>
            <a className="underline" href="/approvals/inbox">Open approval inbox</a>
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-medium text-[var(--muted-foreground)]">Proposed Changes (Current vs Target)</div>
          <div className="divide-y divide-border rounded-md border border-border">
            {current.changes.map(c => (
              <div key={c.id} className="grid grid-cols-3 gap-2 px-3 py-2 text-xs">
                <span className="font-medium">{c.attributeCode}</span>
                <span className="text-[var(--muted-foreground)]">{c.previousDisplay ?? "—"}</span>
                <span>{c.newDisplay ?? "—"}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium text-[var(--muted-foreground)]">Attachments</div>
            {canManage && current.status === "Draft" && (
              <label className="cursor-pointer text-xs text-[var(--primary)] underline">
                Upload PDF/Image/DOCX
                <input type="file" className="hidden" disabled={busy} onChange={e => { void upload(e.target.files?.[0]); e.target.value = "" }} />
              </label>
            )}
          </div>
          {uploadProgress !== null && <div className="text-xs text-[var(--muted-foreground)]">Uploading {uploadProgress}%...</div>}
          {(attachmentsQuery.data ?? []).length === 0 ? (
            <div className="text-xs text-[var(--muted-foreground)]">No attachments uploaded.</div>
          ) : (
            <div className="space-y-1">
              {(attachmentsQuery.data ?? []).map(a => (
                <div key={a.id} className="flex items-center justify-between rounded border border-border px-3 py-1.5 text-xs">
                  <span>{a.fileName} ({Math.max(1, Math.round(a.fileSize / 1024))} KB)</span>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={async () => {
                      const blob = await movementsApi.downloadAttachment(companyId, current.id, a.id)
                      const url = URL.createObjectURL(blob); const link = document.createElement("a")
                      link.href = url; link.download = a.fileName; link.click(); URL.revokeObjectURL(url)
                    }}>Download</Button>
                    {canManage && current.status === "Draft" && (
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => removeAttachment(a.id)}>Remove</Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && <Alert variant="destructive">{error}</Alert>}
        <DialogActions>
          {canManage && current.status === "Draft" && (
            <>
              <Button type="button" disabled={busy} onClick={submitMovement}>Submit for approval</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={onEdit}>Edit draft</Button>
            </>
          )}
          {canManage && current.status === "ExecutionFailed" && (
            <Button type="button" disabled={busy} onClick={retryExecution}>Retry execution</Button>
          )}
          {canManage && ["Draft", "PendingApproval", "Approved", "Scheduled", "ExecutionFailed"].includes(current.status) && (
            <Button type="button" variant="destructive" disabled={busy} onClick={cancelMovement}>Cancel movement</Button>
          )}
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button>
        </DialogActions>
      </div>
    </Dialog>
  )
}

export default function EmployeeMovementsPage() {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const companyGeneration = useCompanyGeneration()
  const canManage = usePermission("personnel.movements.manage")
  const canReadPerformance = usePermission("performance.history.read")
  const [params] = useSearchParams()
  const handoffEmployee = params.get("employee")
  const handoffResult = params.get("performance")
  const queryClient = useQueryClient()
  const [search, setSearch] = useState("")
  const [filters, setFilters] = useState<MovementFilters>({ employeeId: handoffEmployee ?? undefined })
  const [editing, setEditing] = useState<EmployeeMovement | "new" | null>(null)
  const [selected, setSelected] = useState<EmployeeMovement | null>(null)

  const singleCompanyId = companyIds.length === 1 ? companyIds[0] : null
  const listQuery = useQuery({
    queryKey: ["personnel-movements", singleCompanyId, companyGeneration, filters],
    enabled: Boolean(singleCompanyId),
    queryFn: ({ signal }) => movementsApi.list(singleCompanyId!, filters, signal),
  })
  const optionsQuery = useQuery({
    queryKey: ["personnel-movements-options", singleCompanyId, companyGeneration],
    enabled: Boolean(singleCompanyId),
    queryFn: ({ signal }) => movementsApi.options(singleCompanyId!, undefined, signal),
  })
  const performanceQuery = useQuery({
    queryKey: ["performance", singleCompanyId, "history", handoffEmployee],
    enabled: Boolean(singleCompanyId && handoffEmployee && handoffResult && canReadPerformance && canManage),
    queryFn: ({ signal }) => historyApi.employee(singleCompanyId!, handoffEmployee!, signal),
  })
  const source = performanceQuery.data?.results.find(x => x.resultId === handoffResult && (x.probationary || x.personnelRecommendation))
  const handoff = source && handoffEmployee && optionsQuery.data?.employees.some(x => x.id === handoffEmployee)
    ? { employeeId: handoffEmployee, resultId: source.resultId, periodName: source.periodName } : undefined

  if (!singleCompanyId) {
    return (
      <div className="space-y-4">
        <PageHeader title="Employee Movements" description="Manage company and cross-company employee movements." />
        <EmptyState icon={<ArrowRightLeft />} title="Select a single company" description="Choose one company in the company switcher to view and manage employee movements." />
      </div>
    )
  }

  const rows = (listQuery.data ?? []).filter(item => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return item.movementNumber.toLowerCase().includes(q) ||
      item.employeeName.toLowerCase().includes(q) ||
      item.employeeNumber.toLowerCase().includes(q) ||
      item.movementTypeName.toLowerCase().includes(q)
  })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["personnel-movements", singleCompanyId] })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Movements"
        description="Prepare promotions, transfers, reassignments, regularizations, and cross-company movements."
        actions={canManage && writeCompanyId === singleCompanyId && optionsQuery.data ? (
          <Button type="button" onClick={() => setEditing("new")}><Plus className="mr-1.5 h-4 w-4" />
            {handoff ? "Prepare movement from evaluation" : "New movement"}</Button>
        ) : undefined}
      />
      {handoff && <Alert>Performance reference available for {handoff.periodName}.</Alert>}

      <DirectorySurface
        title="Movements"
        summary={listQuery.data ? `${rows.length} movements` : undefined}
        toolbar={
          <div className="grid gap-3 sm:grid-cols-4">
            <SearchInput label="Search movements" value={search} onChange={setSearch} placeholder="Search number, employee, type..." />
            <SearchableSelect aria-label="Filter by employee" value={filters.employeeId ?? ""}
              onValueChange={nextValue => setFilters(p => ({ ...p, employeeId: nextValue || undefined }))}
              placeholder="All employees"
              options={(optionsQuery.data?.employees ?? []).map(e => ({ value: e.id, label: `${e.employeeNumber} · ${e.name}` }))} />
            <SearchableSelect aria-label="Filter by movement type" value={filters.movementTypeId ?? ""}
              onValueChange={nextValue => setFilters(p => ({ ...p, movementTypeId: nextValue || undefined }))}
              placeholder="All movement types"
              options={(optionsQuery.data?.movementTypes ?? []).map(t => ({ value: t.id, label: t.name }))} />
            <Select aria-label="Filter by status" value={filters.status ?? ""}
              onChange={e => setFilters(p => ({ ...p, status: e.target.value || undefined }))}>
              <option value="">All statuses</option>
              {["Draft", "PendingApproval", "Approved", "Scheduled", "Completed", "ExecutionFailed", "Rejected", "Cancelled"].map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
        }
      >
        {listQuery.isPending ? (
          <LoadingState rows={3} className="p-5">Loading employee movements…</LoadingState>
        ) : listQuery.error ? (
          <div className="p-5"><Alert variant="destructive">{errorText(listQuery.error)}</Alert></div>
        ) : rows.length > 0 ? (
          <DirectoryRows
            label="Employee movements"
            rows={rows}
            columns={[
              { key: "number", label: "Movement", primary: true, cell: item => <button type="button" className="text-left font-medium underline" onClick={() => setSelected(item)}>{item.movementNumber}</button> },
              { key: "employee", label: "Employee", cell: item => `${item.employeeNumber} · ${item.employeeName}` },
              { key: "type", label: "Type", cell: item => item.movementTypeName },
              { key: "effective", label: "Effective", cell: item => item.effectiveDate },
              { key: "executed", label: "Executed", cell: item => item.executedDate ?? "—" },
              { key: "target", label: "Target", cell: item => item.isCrossCompany ? `To ${item.targetCompanyName}` : item.companyName },
              { key: "status", label: "Status", cell: item => item.status },
            ]}
          />
        ) : (
          <EmptyState icon={<ArrowRightLeft />} title="No employee movements found" description="Create a draft movement or adjust your filters." />
        )}
      </DirectorySurface>

      {editing && optionsQuery.data && (
        <MovementForm
          companyId={singleCompanyId}
          item={editing === "new" ? undefined : editing}
          initialOptions={optionsQuery.data}
          handoff={editing === "new" ? handoff : undefined}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); refresh() }}
        />
      )}

      {selected && (
        <MovementDetails
          companyId={singleCompanyId}
          item={selected}
          canManage={canManage && writeCompanyId === singleCompanyId}
          onClose={() => setSelected(null)}
          onEdit={() => { const target = selected; setSelected(null); setEditing(target) }}
          onChanged={refresh}
        />
      )}
    </div>
  )
}
