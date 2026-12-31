import { FormField } from "@/components/ui/form-field"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { usePermission } from "@/features/auth/hooks/use-account"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { onboardingApi as api, type OnboardingRecord, type OnboardingTask, type TaskAction } from "./onboarding-api"

const actionLabels = { start: "Start", complete: "Complete", reassign: "Reassign", waive: "Waive", acknowledge: "Acknowledge" }
const isSource = (task: OnboardingTask) => ["Contract", "Account", "DocumentRequirement"].includes(task.verification)

export default function Checklist({ record, company, manage, canAct, employeeId, changed, self = false }: {
  record: OnboardingRecord
  company: string
  manage: boolean
  self?: boolean
  canAct: boolean
  employeeId?: string | null
  changed: (updated: OnboardingRecord) => Promise<void>
}) {
  const [filter, setFilter] = useState("all")
  const documents = usePermission(self ? "employees.documents.self.read" : "employees.documents.read")
  const contracts = usePermission("personnel.contracts.read")
  const [editing, setEditing] = useState<{ task: string; action: TaskAction } | null>(null)
  const [remarks, setRemarks] = useState("")
  const [assigned, setAssigned] = useState("")
  const options = useQuery({
    queryKey: ["onboarding", company, "assignment-options"], enabled: manage && editing?.action === "reassign",
    queryFn: ({ signal }) => api.initialization(company, signal),
  })
  const mutation = useMutation({ mutationFn: async () => {
    if (!editing) return
    await changed(await api.taskAction(company, record.id, editing.task, {
      action: editing.action, remarks, assignedEmployeeId: assigned || null, rowVersion: record.rowVersion,
    }, self))
    setEditing(null)
  } })
  const active = ["NotStarted", "InProgress"].includes(record.status)
  const tasks = record.tasks.filter(task => filter === "all" ||
    filter === "mine" && task.assignedEmployeeId === employeeId || filter === "overdue" && task.overdue || filter === "due" && task.dueSoon)

  function edit(task: OnboardingTask, action: TaskAction) {
    mutation.reset()
    setRemarks("")
    setAssigned(task.assignedEmployeeId)
    setEditing({ task: task.id, action })
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    mutation.mutate()
  }

  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-40 space-y-1">
        <p>{record.completedTasks} of {record.totalTasks} completed{record.waivedTasks > 0 && " · " + record.waivedTasks + " waived"}</p>
        <progress className="block h-2 w-full accent-primary" aria-label="Resolved onboarding tasks"
          max={Math.max(record.totalTasks, 1)} value={record.completedTasks + record.waivedTasks} />
      </div>
      <Select aria-label="Checklist filter" value={filter} onChange={event => setFilter(event.target.value)}>
        <option value="all">All tasks</option>{employeeId && <option value="mine">Assigned to me</option>}<option value="due">Due within 3 days</option><option value="overdue">Overdue</option>
      </Select>
    </div>
    {tasks.length === 0 && <p className="text-sm text-muted-foreground">No tasks match this filter.</p>}
    <ol className="space-y-2">{tasks.map(task => {
      const open = active && !["Completed", "Waived"].includes(task.status)
      const act = canAct && (manage || employeeId === task.assignedEmployeeId) &&
        (!self || task.responsibility === "Employee" && !isSource(task))
      return <li key={task.id} className="space-y-2 rounded-lg border p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><p className="font-medium">{task.name}{task.mandatory && " · Required"}</p>
            <p className="text-sm text-muted-foreground">{task.assigneeName ?? task.responsibility} · Due {task.dueDate}</p></div>
          <p className={task.overdue ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"}>
            {task.overdue ? "Overdue" : task.dueSoon ? "Due soon" : task.sourceReady ? "Source verified" : task.status === "InProgress" ? "In progress" : task.status}
          </p>
        </div>
        {task.instructions && <p className="whitespace-pre-wrap text-sm">{task.instructions}</p>}
        {task.verification === "DocumentRequirement" && documents && <Link className="text-sm underline"
          to={self ? "/account#employee-files" : "/organization/employees/" + record.employeeId + "?tab=documents"}>Open Employee Files</Link>}
        {!self && task.verification === "Contract" && contracts && <Link className="text-sm underline"
          to="/personnel/contracts">Open Personnel Contracts</Link>}
        {task.remarks && <p className="whitespace-pre-wrap text-sm">{task.remarks}</p>}
        {open && <div className="flex flex-wrap gap-2">
          {act && task.status === "Pending" && !task.resolvedAtUtc && !task.sourceReady && task.verification !== "Acknowledgment" && <Button size="sm" variant="outline" onClick={() => edit(task, "start")}>Start</Button>}
          {act && task.verification !== "Acknowledgment" && (!isSource(task) || task.sourceReady) &&
            <Button size="sm" onClick={() => edit(task, "complete")}>Complete</Button>}
          {act && self && task.verification === "Acknowledgment" && <Button size="sm" onClick={() => edit(task, "acknowledge")}>Acknowledge</Button>}
          {manage && task.verification !== "Acknowledgment" && <Button size="sm" variant="outline" onClick={() => edit(task, "reassign")}>Reassign</Button>}
          {manage && <Button size="sm" variant="outline" onClick={() => edit(task, "waive")}>Waive</Button>}
        </div>}
        {editing?.task === task.id && <form onSubmit={submit} className="grid gap-2 border-t pt-2">
          {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
          {editing.action === "reassign" && <FormField label="Assign to">
            <SearchableSelect required value={assigned} onValueChange={nextValue => setAssigned(nextValue)} aria-label="Assign to"
            placeholder="Select employee"
            options={options.data?.employees.map(item => ({ value: item.id, label: item.name }))} />
          </FormField>}
          {task.resolvedAtUtc && editing.action === "waive" && isSource(task) && <p className="text-sm text-muted-foreground">The previously verified source no longer qualifies.</p>}
          {options.error && editing.action === "reassign" && <Alert variant="destructive">{options.error.message}</Alert>}
          <FormField label={editing.action === "waive" ? "Waiver reason" : "Remarks"}>
            <Input
            required={editing.action === "waive"} maxLength={2000} value={remarks} onChange={e => setRemarks(e.target.value)} />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={mutation.isPending || editing.action === "reassign" && !options.isSuccess}>{actionLabels[editing.action]} task</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>}
      </li>
    })}</ol>
    {record.history.length > 0 && <details className="rounded-lg border p-3">
      <summary className="cursor-pointer font-medium">Task history</summary>
      <ul className="mt-2 space-y-2 text-sm">{record.history.map((event, index) => <li key={index}>
        {record.tasks.find(task => task.id === event.taskId)?.name ?? "Onboarding"} · {event.action} · {new Date(event.atUtc).toLocaleString()}
        {event.remarks && <div className="text-muted-foreground">{event.remarks}</div>}
      </li>)}</ul>
    </details>}
  </section>
}
