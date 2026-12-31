import { FormField } from "@/components/ui/form-field"
import { toast } from "@/components/ui/toast-manager"
import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { Checkbox } from "@/components/ui/checkbox"
import { EmptyState } from "@/components/ui/empty-state"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { Select } from "@/components/ui/select"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { clearanceCategories, offboardingApi as api, responsibilities, verificationMethods, type Choice, type Template, type TemplateInput, type TemplateOptions, type TemplateTask } from "./offboarding-api"

const newTask = (): TemplateTask => ({
  name: "", instructions: "", responsibility: 1, employeeId: null, dueOffset: 0,
  mandatory: true, verification: 1, documentTypeId: null, responsibleDepartmentId: null, category: 0,
})

export default function TemplatesPage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writeCompany = useWriteCompanyId()
  const manage = usePermission("offboarding.templates.manage")
  return <div className="space-y-6">
    <PageHeader title="Offboarding Templates" />
    {company ? <Templates key={company + ":" + generation} company={company} manage={manage && company === writeCompany} />
      : <Alert>Select one company to view its templates.</Alert>}
  </div>
}

function Templates({ company, manage }: { company: string; manage: boolean }) {
  const [editor, setEditor] = useState<Template | "new" | null>(null)
  const client = useQueryClient()
  const key = ["offboarding", company, "templates"]
  const templates = useQuery({ queryKey: key, queryFn: ({ signal }) => api.templates(company, signal) })
  const options = useQuery({
    queryKey: ["offboarding", company, "template-options"], enabled: editor !== null && manage,
    queryFn: ({ signal }) => api.templateOptions(company, signal),
  })
  return <>
    <DirectorySurface title="Checklists" toolbar={manage && <Button onClick={() => setEditor("new")}>New template</Button>}>
      {templates.isPending ? <LoadingState rows={3}>Loading templates…</LoadingState>
        : templates.error ? <ErrorState className="p-4" message={templates.error.message} onRetry={() => void templates.refetch()} />
        : templates.data.length === 0 ? <div className="p-4"><EmptyState title="No offboarding templates." /></div>
        : <DirectoryRows label="Offboarding templates" rows={templates.data} columns={[
          { key: "name", label: "Template", sortValue: item => item.name, primary: true, cell: item => <>{item.name}{item.isDefault && " (company default)"}<div className="text-sm text-muted-foreground">{item.description}</div></> },
          { key: "tasks", label: "Tasks", sortValue: item => item.tasks.length, cell: item => item.tasks.length },
          { key: "revision", label: "Revision", sortValue: item => item.revision, cell: item => item.revision },
          { key: "status", label: "Status", cell: item => <DirectoryState active={item.isActive} /> },
          { key: "action", label: "Actions", actions: true, cell: item => <Button variant="outline" onClick={() => setEditor(item)}>{manage ? "Edit" : "View"}</Button> },
        ]} />}
    </DirectorySurface>
    {editor && <Dialog title={editor === "new" ? "New template" : editor.name} onClose={() => setEditor(null)} size="xl">
      {manage && options.data ? <TemplateEditor template={editor === "new" ? undefined : editor} options={options.data}
        save={async input => {
          await api.saveTemplate(company, input, editor === "new" ? undefined : editor)
          setEditor(null)
          toast.success("Template saved.")
          await client.invalidateQueries({ queryKey: key })
        }} /> : manage ? options.error ? <ErrorState className="p-4" message={options.error.message} onRetry={() => void options.refetch()} />
          : <LoadingState className="p-0">Loading template options…</LoadingState>
          : editor !== "new" && <ol className="list-decimal space-y-3 pl-5">{editor.tasks.map((task, i) =>
            <li key={i}>{task.name}<div className="text-sm text-muted-foreground">
              {clearanceCategories[task.category ?? 0] ?? "Other"}
            </div><div className="whitespace-pre-wrap text-sm text-muted-foreground">{task.instructions}</div></li>)}</ol>}
    </Dialog>}
  </>
}

function choices(items: Choice[]) {
  return items.map(item => ({ value: item.id, label: item.name }))
}

function TemplateEditor({ template, options, save }: {
  template?: Template
  options: TemplateOptions
  save: (input: TemplateInput) => Promise<void>
}) {
  const [draft, setDraft] = useState<TemplateInput>(template ? {
    ...template, description: template.description ?? "",
    tasks: template.tasks.map(task => ({ ...task, category: task.category ?? 0, responsibleDepartmentId: task.responsibleDepartmentId ?? null })),
  } : {
    name: "", description: "", separationReasonId: null, departmentId: null, positionId: null, isActive: true, isDefault: false, tasks: [newTask()],
  })
  const mutation = useMutation({ mutationFn: save })
  const update = (changes: Partial<TemplateInput>) => setDraft(current => ({ ...current, ...changes }))
  const updateTask = (index: number, changes: Partial<TemplateTask>) =>
    update({ tasks: draft.tasks.map((task, i) => i === index ? { ...task, ...changes } : task) })
  function move(index: number, direction: number) {
    const tasks = [...draft.tasks]
    const target = index + direction
    ;[tasks[index], tasks[target]] = [tasks[target], tasks[index]]
    update({ tasks })
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    mutation.mutate(draft)
  }
  const positions = options.positions.filter(position => !draft.departmentId ||
    options.assignments.some(assignment => assignment.id === position.id && assignment.departmentId === draft.departmentId))
  return <form onSubmit={submit} className="space-y-4">
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField label="Name">
        <Input required maxLength={150} value={draft.name} onChange={e => update({ name: e.target.value })} />
      </FormField>
      <FormField label="Description">
        <Input maxLength={2000} value={draft.description} onChange={e => update({ description: e.target.value })} />
      </FormField>
      <FormField label="Separation type">
        <SearchableSelect disabled={draft.isDefault} value={draft.separationReasonId ?? ""}
        onValueChange={nextValue => update({ separationReasonId: nextValue || null })} aria-label="Separation type"
        placeholder="All separation types"
        options={choices(options.separationReasons)} />
      </FormField>
      <FormField label="Department">
        <SearchableSelect disabled={draft.isDefault} value={draft.departmentId ?? ""}
        onValueChange={nextValue => update({ departmentId: nextValue || null, positionId: null })}
        aria-label="Department" placeholder="All departments"
        options={choices(options.departments)} />
      </FormField>
      <FormField label="Position">
        <SearchableSelect disabled={draft.isDefault} value={draft.positionId ?? ""}
        onValueChange={nextValue => update({ positionId: nextValue || null })} aria-label="Position"
        placeholder="All positions"
        options={choices(positions)} />
      </FormField>
      <label><Checkbox checked={draft.isActive} onChange={e => update({ isActive: e.target.checked, isDefault: e.target.checked && draft.isDefault })} /> Active</label>
      <label><Checkbox checked={draft.isDefault} onChange={e => update(e.target.checked
        ? { isDefault: true, isActive: true, separationReasonId: null, departmentId: null, positionId: null } : { isDefault: false })} /> Company default</label>
    </div>
    {draft.tasks.map((task, index) => <fieldset key={index} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
      <legend className="px-1 font-medium">Task {index + 1}</legend>
      <FormField label="Task name">
        <Input required maxLength={150} value={task.name} onChange={e => updateTask(index, { name: e.target.value })} />
      </FormField>
      <FormField label="Instructions">
        <Input maxLength={2000} value={task.instructions ?? ""} onChange={e => updateTask(index, { instructions: e.target.value })} />
      </FormField>
      <FormField label="Responsible person or role">
        <Select value={task.responsibility} onChange={e => updateTask(index, { responsibility: Number(e.target.value), employeeId: null })}>
        {responsibilities.map((name, i) => <option value={i + 1} key={name}>{name}</option>)}
      </Select>
      </FormField>
      {task.responsibility === 4 && <FormField label="Employee">
        <SearchableSelect required value={task.employeeId ?? ""}
        onValueChange={nextValue => updateTask(index, { employeeId: nextValue || null })} aria-label="Employee"
        placeholder="Select employee"
        options={choices(options.employees)} />
      </FormField>}
      <FormField label="Clearance category">
        <Select value={task.category} onChange={e => updateTask(index, { category: Number(e.target.value) })}>{clearanceCategories.map((name, i) => <option value={i} key={name}>{name}</option>)}</Select>
      </FormField>
      <FormField label="Responsible department">
        <SearchableSelect value={task.responsibleDepartmentId ?? ""}
        onValueChange={nextValue => updateTask(index, { responsibleDepartmentId: nextValue || null })}
        aria-label="Responsible department" placeholder="No specific department"
        options={choices(options.departments)} />
      </FormField>
      <FormField label="Verification">
        <Select value={task.verification} onChange={e => {
        const verification = Number(e.target.value)
        updateTask(index, { verification, documentTypeId: null, ...(verification === 5 ? { responsibility: 2, employeeId: null } : {}) })
      }}>
        {verificationMethods.map((name, i) => <option value={i + 1} key={name}>{name}</option>)}
      </Select>
      </FormField>
      {task.verification === 3 && <FormField label="Document type">
        <SearchableSelect required value={task.documentTypeId ?? ""}
        onValueChange={nextValue => updateTask(index, { documentTypeId: nextValue || null })}
        aria-label="Document type" placeholder="Select document type"
        options={choices(options.documentTypes)} />
      </FormField>}
      <FormField label="Due days from separation">
        <Input type="number" required min={-365} max={365} value={task.dueOffset} onChange={e => updateTask(index, { dueOffset: Number(e.target.value) })} />
      </FormField>
      <label className="self-end"><Checkbox checked={task.mandatory} onChange={e => updateTask(index, { mandatory: e.target.checked })} /> Mandatory</label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="button" size="sm" variant="outline" disabled={index === 0} onClick={() => move(index, -1)}>Move up</Button>
        <Button type="button" size="sm" variant="outline" disabled={index === draft.tasks.length - 1} onClick={() => move(index, 1)}>Move down</Button>
        <Button type="button" size="sm" variant="outline" disabled={draft.tasks.length === 1} onClick={() => update({ tasks: draft.tasks.filter((_, i) => i !== index) })}>Remove task</Button>
      </div>
    </fieldset>)}
    <div className="flex flex-wrap justify-between gap-2">
      <Button type="button" variant="outline" disabled={draft.tasks.length >= 100} onClick={() => update({ tasks: [...draft.tasks, newTask()] })}>Add task</Button>
      <Button type="submit" disabled={mutation.isPending}>Save template</Button>
    </div>
  </form>
}
