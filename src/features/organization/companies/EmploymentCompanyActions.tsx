import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiRequest } from "@/services/api-client"
import { useCompanyId } from "@/services/company-context"
import { useCompanies } from "./company-api"
import type { Employee } from "@/features/organization/employees/schemas/employee-schema"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Alert } from "@/components/ui/alert"
import Dialog from "@/components/ui/dialog"

type Mode = "transfer" | "concurrent-employments" | "additional-assignments"
type Option = { id: string; name: string; isActive: boolean; allowsAccess?: boolean }
const titles: Record<Mode, string> = { transfer: "Transfer to another company", "concurrent-employments": "Add concurrent employment", "additional-assignments": "Add concurrent position" }
export default function EmploymentCompanyActions({ employee }: { employee: Employee }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const companies = useCompanies()
  const companyId = useCompanyId()
  const company = companies.data?.find(c => c.id === companyId)
  return <section className="space-y-3 rounded-lg border border-border bg-card p-4">
    <h3 className="text-base font-semibold">Company employment — {company?.displayName}</h3>
    <p className="text-sm text-muted-foreground">History and documents stay with this company. Additional positions are secondary assignments; overlapping primary assignments are not allowed.</p>
    <div className="flex flex-wrap gap-2">{(Object.keys(titles) as Mode[]).map(key => <Button key={key} variant="outline" onClick={() => setMode(key)}>{titles[key]}</Button>)}</div>
    {mode && <EmploymentDialog key={mode} mode={mode} employee={employee} onClose={() => setMode(null)} />}
  </section>
}

function EmploymentDialog({ mode, employee, onClose }: { mode: Mode; employee: Employee; onClose: () => void }) {
  const client = useQueryClient()
  const selected = useCompanyId()
  const companies = useCompanies()
  const additional = mode === "additional-assignments"
  const [target, setTarget] = useState(additional ? selected ?? "" : "")
  const [form, setForm] = useState({ employeeNumber: "", departmentId: "", positionId: "", employmentTypeId: "", employmentStatusId: "", sourceEndStatusId: "", effectiveFrom: "", effectiveTo: "", reason: "" })
  const lookups = useQuery({ queryKey: ["company-employment-lookups", target], enabled: !!target,
    queryFn: async ({ signal }) => {
      const load = (path: string) => apiRequest<Option[]>("/api/organization/" + path, { companyId: target, signal })
      const [departments, positions, types, statuses] = await Promise.all([load("departments"), load("positions"), load("employment-types"), load("employment-statuses")])
      return { departments, positions, types, statuses }
    }, retry: false,
  })
  const sourceStatuses = useQuery({ queryKey: ["source-ending-statuses"], enabled: mode === "transfer",
    queryFn: ({ signal }) => apiRequest<Option[]>("/api/organization/employment-statuses", { signal }),
  })
  const save = useMutation({ mutationFn: () => apiRequest(`/api/organization/employees/${employee.id}/${mode}`, {
    method: "POST", body: { ...form, targetCompanyId: target, rowVersion: employee.rowVersion,
      effectiveTo: form.effectiveTo || null, sourceEndStatusId: form.sourceEndStatusId || null },
  }), onSuccess: async () => { await client.invalidateQueries(); onClose() } })
  const optionField = (key: "departmentId" | "positionId" | "employmentTypeId" | "employmentStatusId" | "sourceEndStatusId", label: string, items: Option[] = []) =>
    <FormField label={label}>
      <SearchableSelect required value={form[key]} onValueChange={nextValue => setForm({ ...form, [key]: nextValue })}
      placeholder={`Select ${label.toLowerCase()}`}
      options={items.filter(item => item.isActive).map(item => ({ value: item.id, label: item.name }))} />
    </FormField>
  return <Dialog title={titles[mode]} onClose={() => { if (!save.isPending) onClose() }}>
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); save.mutate() }}>
      <p className="text-sm text-muted-foreground">Source: {companies.data?.find(c => c.id === selected)?.displayName} · {employee.employeeNumber}</p>
      {!additional && <FormField label="Destination company">
        <SearchableSelect required value={target}
        onValueChange={nextValue => {
        setTarget(nextValue); setForm({ ...form, departmentId: "", positionId: "", employmentTypeId: "", employmentStatusId: "" })
      }}
        aria-label="Destination company" placeholder="Select destination"
        options={companies.data?.filter(c => c.id !== selected).map(c => ({ value: c.id, label: `${c.displayName} (${c.code})` }))} />
      </FormField>}
      {target && lookups.isPending && <LoadingState className="p-0">Loading destination organization…</LoadingState>}
      {lookups.isError && <Alert variant="destructive">{lookups.error.message}</Alert>}
      {!additional && <FormField label="Destination employee number">
        <Input required maxLength={50} value={form.employeeNumber} onChange={event => setForm({ ...form, employeeNumber: event.target.value })} />
      </FormField>}
      {optionField("departmentId", "Department", lookups.data?.departments)}
      {optionField("positionId", "Position", lookups.data?.positions)}
      {optionField("employmentTypeId", "Employment type", lookups.data?.types)}
      {!additional && optionField("employmentStatusId", "Destination employment status", lookups.data?.statuses.filter(s => s.allowsAccess))}
      {mode === "transfer" && optionField("sourceEndStatusId", "Source ending status", sourceStatuses.data?.filter(s => !s.allowsAccess))}
      <FormField label="Effective from">
        <Input type="date" required value={form.effectiveFrom} onChange={event => setForm({ ...form, effectiveFrom: event.target.value })} />
      </FormField>
      {additional && <FormField label="Effective to (optional)">
        <Input type="date" value={form.effectiveTo} onChange={event => setForm({ ...form, effectiveTo: event.target.value })} />
      </FormField>}
      <FormField label="Reason">
        <Input required maxLength={500} value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })} />
      </FormField>
      {mode === "transfer" && <Alert variant="info">The source employment and assignments close the day before the destination starts. Both companies must authorize this transfer.</Alert>}
      {save.isError && <Alert variant="destructive">{save.error.message}</Alert>}
      <Button type="submit" disabled={save.isPending || !lookups.data}>{save.isPending ? "Saving…" : "Save employment change"}</Button>
    </form>
  </Dialog>
}
