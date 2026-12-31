import { FormField } from "@/components/ui/form-field"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { clearanceCategories } from "./offboarding-api"
import { casesApi as api, type ClearanceTask, type OffboardingCase, type TaskActionKind } from "./case-api"
import { myOffboardingApi } from "./my-offboarding-api"

const categoryIndex: Record<string, number> = {
  Other: 0, HrDocumentation: 1, DepartmentTurnover: 2, ItEquipmentAndAccess: 3,
  AdministrationProperty: 4, FinanceObligations: 5, LeaveAndAttendance: 6, EmployeeAcknowledgments: 7,
}
const categoryLabel = (category: string) => clearanceCategories[categoryIndex[category] ?? 0] ?? category
const statusLabel = (status: string) => status === "InProgress" ? "In progress" : status
const actionLabel: Record<TaskActionKind, string> = {
  start: "Start", complete: "Complete", acknowledge: "Acknowledge", reassign: "Reassign", waive: "Waive", reopen: "Reopen",
}

type DepartmentSummary = { id: string; name: string; total: number; resolved: number; open: number; overdue: number }

export default function ClearanceChecklist({ record, company, manage, canAct, employeeId, changed, self = false }: {
  record: OffboardingCase
  company: string
  manage: boolean
  canAct: boolean
  employeeId: string | null
  changed: (updated: OffboardingCase) => Promise<void>
  self?: boolean
}) {
  const [person, setPerson] = useState("all")
  const [status, setStatus] = useState("all")
  const [category, setCategory] = useState("all")
  const [department, setDepartment] = useState("all")
  const [editing, setEditing] = useState<{ task: string; action: TaskActionKind } | null>(null)
  const [remarks, setRemarks] = useState("")
  const [assigned, setAssigned] = useState("")
  const [responsibleDepartment, setResponsibleDepartment] = useState("")
  const employeeProfile = usePermission("employees.read")
  const documentPermission = usePermission(self ? "employees.documents.self.read" : "employees.documents.read")
  const documents = documentPermission && (self || employeeProfile)
  const contracts = usePermission("personnel.contracts.read")
  const leave = usePermission("leave.administration.read")
  const scheduling = usePermission("scheduling.schedules.read")
  const options = useQuery({
    queryKey: ["offboarding", company, "case-options"], enabled: !self && manage && editing?.action === "reassign",
    queryFn: ({ signal }) => api.options(company, signal),
  })
  const mutation = useMutation({ mutationFn: async () => {
    if (!editing) return
    const body = {
      action: editing.action, remarks: remarks.trim() || null,
      assignedEmployeeId: editing.action === "reassign" ? assigned || null : null,
      responsibleDepartmentId: editing.action === "reassign" ? responsibleDepartment || null : null,
      rowVersion: record.rowVersion,
    }
    const updated = self
      ? await myOffboardingApi.taskAction(company, record.id, editing.task, body)
      : await api.taskAction(company, record.id, editing.task, body)
    await changed(updated)
    setEditing(null)
  } })
  const active = record.status === "Open"

  const people = [...new Map(record.tasks.map(task =>
    [task.assigneeId, task.assigneeName ?? task.responsibility])).entries()]
  const categories = [...new Set(record.tasks.map(task => task.category))]
  const summaries = [...record.tasks.reduce((groups, task) => {
    const id = task.responsibleDepartmentId ?? "none"
    const current = groups.get(id) ?? {
      id, name: task.responsibleDepartmentName ?? "No responsible department", total: 0, resolved: 0, open: 0, overdue: 0,
    }
    current.total++
    if (task.status === "Completed" || task.status === "Waived") current.resolved++
    else current.open++
    if (task.overdue) current.overdue++
    groups.set(id, current)
    return groups
  }, new Map<string, DepartmentSummary>()).values()]

  const tasks = record.tasks.filter(task => {
    const taskDepartment = task.responsibleDepartmentId ?? "none"
    const matchesPerson = self || person === "all" ||
      (person === "mine" ? task.assigneeId === employeeId : task.assigneeId === person)
    const matchesStatus = status === "all" ||
      (status === "overdue" ? task.overdue :
        status === "open" ? !["Completed", "Waived"].includes(task.status) : task.status === status)
    return matchesPerson && matchesStatus &&
      (category === "all" || task.category === category) &&
      (self || department === "all" || taskDepartment === department)
  })

  function edit(task: ClearanceTask, action: TaskActionKind) {
    mutation.reset()
    setRemarks("")
    setAssigned(task.assigneeId)
    setResponsibleDepartment(task.responsibleDepartmentId ?? "")
    setEditing({ task: task.id, action })
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    mutation.mutate()
  }

  return <section className="space-y-4">
    <div className="min-w-40 space-y-1">
      <p>{record.completedTasks} of {record.totalTasks} completed
        {record.waivedTasks > 0 && " · " + record.waivedTasks + " waived"}
        {record.overdueTasks > 0 && " · " + record.overdueTasks + " overdue"}</p>
      <progress className="block h-2 w-full accent-primary" aria-label="Resolved clearance tasks"
        max={Math.max(record.totalTasks, 1)} value={record.completedTasks + record.waivedTasks} />
    </div>

    {!self && summaries.length > 0 && <div className="space-y-2">
      <p className="font-medium">Departmental clearance summary</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {summaries.map(summary => <button type="button" key={summary.id}
          aria-pressed={department === summary.id}
          className={"rounded-lg border p-3 text-left transition-colors " +
            (department === summary.id ? "border-primary bg-muted" : "hover:bg-muted")}
          onClick={() => setDepartment(department === summary.id ? "all" : summary.id)}>
          <span className="block font-medium">{summary.name}</span>
          <span className="block text-sm text-muted-foreground">{summary.resolved}/{summary.total} resolved
            {summary.open > 0 && ` · ${summary.open} open`}{summary.overdue > 0 && ` · ${summary.overdue} overdue`}</span>
        </button>)}
      </div>
    </div>}

    <div className={self ? "grid gap-2 sm:grid-cols-2" : "grid gap-2 sm:grid-cols-2 lg:grid-cols-4"}>
      {!self && <FormField label="Responsible person">
        <SearchableSelect aria-label="Responsible person filter" value={person} onValueChange={nextValue => setPerson(nextValue || "all")}
        options={[
          { value: "all", label: "All responsible people" },
          ...(employeeId ? [{ value: "mine", label: "Assigned to me" }] : []),
          ...people.map(([id, name]) => ({ value: id, label: name })),
        ]} />
      </FormField>}
      <FormField label="Status">
        <Select aria-label="Task status filter"
        value={status} onChange={event => setStatus(event.target.value)}>
        <option value="all">All statuses</option><option value="open">Open tasks</option><option value="Pending">Pending</option>
        <option value="InProgress">In progress</option><option value="Completed">Completed</option>
        <option value="Waived">Waived</option><option value="overdue">Overdue</option>
      </Select>
      </FormField>
      <FormField label="Category">
        <Select aria-label="Clearance category filter"
        value={category} onChange={event => setCategory(event.target.value)}>
        <option value="all">All categories</option>
        {categories.map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}
      </Select>
      </FormField>
      {!self && <FormField label="Department">
        <SearchableSelect aria-label="Responsible department filter" value={department}
        onValueChange={nextValue => setDepartment(nextValue || "all")}
        options={[
          { value: "all", label: "All departments" },
          ...summaries.map(item => ({ value: item.id, label: item.name })),
        ]} />
      </FormField>}
    </div>

    {tasks.length === 0 && <p className="text-sm text-muted-foreground">No clearance tasks match these filters.</p>}
    <ol className="space-y-2">{tasks.map(task => {
      const open = active && !["Completed", "Waived"].includes(task.status) && !task.resolvedAtUtc
      const degraded = active && task.requiresSource && !!task.resolvedAtUtc && !task.sourceReady &&
        !["Completed", "Waived"].includes(task.status)
      const mine = !!employeeId && task.assigneeId === employeeId
      const selfManaged = self && mine && task.responsibility === "Employee" &&
        ["Manual", "Acknowledgment"].includes(task.verification)
      const act = active && canAct && (self ? selfManaged :
        (manage || mine) && (task.verification !== "Acknowledgment" || mine))
      const canStart = act && open && task.status === "Pending" && task.verification !== "Acknowledgment"
      const canComplete = act && open && !(self && task.verification === "Acknowledgment") &&
        (!task.requiresSource || task.sourceReady)
      const canAcknowledge = self && act && open && task.verification === "Acknowledgment"
      const canReassign = !self && manage && open && task.verification !== "Acknowledgment"
      const canWaive = !self && manage && (open || degraded)
      const canReopen = !self && manage && (task.status === "Completed" || task.status === "Waived" || degraded)
      return <li key={task.id} className="space-y-2 rounded-lg border p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><p className="font-medium">{task.name}{task.mandatory && " · Required"}</p>
            <p className="text-sm text-muted-foreground">
              {task.assigneeName ?? task.responsibility}
              {task.responsibleDepartmentName && " · " + task.responsibleDepartmentName}
              {" · "}{categoryLabel(task.category)} · Due {task.dueDate}
            </p></div>
          <p className={task.overdue ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"}>
            {task.overdue ? "Overdue" : statusLabel(task.status)}
            {task.requiresSource && ` · ${task.sourceReady ? "Source verified" : "Source review required"}`}
          </p>
        </div>
        {task.instructions && <p className="whitespace-pre-wrap text-sm">{task.instructions}</p>}
        {task.verification === "DocumentRequirement" && documents && <Link className="text-sm underline"
          to={self ? "/account#employee-files" : "/organization/employees/" + record.employeeId + "?tab=documents"}>Open Employee Files</Link>}
        {!self && task.verification === "ContractClosed" && contracts && <Link className="text-sm underline"
          to="/personnel/contracts">Open Personnel Contracts</Link>}
        {!self && task.verification === "LeaveReview" && leave && <Link className="text-sm underline"
          to="/leave/administration">Review Leave Administration</Link>}
        {!self && task.verification === "SchedulingReview" && scheduling && <Link className="text-sm underline"
          to="/scheduling/administration">Review Schedule Administration</Link>}
        {task.remarks && <p className="whitespace-pre-wrap text-sm">{task.remarks}</p>}
        {(canStart || canComplete || canAcknowledge || canReassign || canWaive || canReopen) &&
          <div className="flex flex-wrap gap-2">
            {canStart && <Button size="sm" variant="outline" onClick={() => edit(task, "start")}>Start</Button>}
            {canComplete && <Button size="sm" onClick={() => edit(task, "complete")}>Complete</Button>}
            {canAcknowledge && <Button size="sm" onClick={() => edit(task, "acknowledge")}>Acknowledge</Button>}
            {canReassign && <Button size="sm" variant="outline" onClick={() => edit(task, "reassign")}>Reassign</Button>}
            {canWaive && <Button size="sm" variant="outline" onClick={() => edit(task, "waive")}>Waive</Button>}
            {canReopen && <Button size="sm" variant="outline" onClick={() => edit(task, "reopen")}>Reopen</Button>}
          </div>}
        {editing?.task === task.id && <form onSubmit={submit} className="grid gap-2 border-t pt-2">
          {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
          {!self && editing.action === "reassign" && <>
            <FormField label="Assign to">
              <SearchableSelect required value={assigned} onValueChange={nextValue => setAssigned(nextValue)} aria-label="Assign to"
              placeholder="Select employee"
              options={options.data?.employees.map(item => ({ value: item.id, label: item.name }))} />
            </FormField>
            <FormField label="Responsible department">
              <SearchableSelect value={responsibleDepartment} onValueChange={nextValue => setResponsibleDepartment(nextValue)}
              aria-label="Responsible department" placeholder="No responsible department"
              options={options.data?.departments.map(item => ({ value: item.id, label: item.name }))} />
            </FormField>
            {options.error && <Alert variant="destructive">{options.error.message}</Alert>}
          </>}
          {degraded && editing.action === "waive" &&
            <p className="text-sm text-muted-foreground">The previously verified source no longer qualifies.</p>}
          <FormField label={editing.action === "waive" ? "Waiver reason" : editing.action === "reopen" ? "Reopening reason"
              : editing.action === "complete" ? "Completion remarks"
              : editing.action === "acknowledge" ? "Acknowledgement remarks" : "Remarks"}>
            <Input required={editing.action === "waive" || editing.action === "reopen"} maxLength={2000}
              value={remarks} onChange={event => setRemarks(event.target.value)} />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm"
              disabled={mutation.isPending || (!self && editing.action === "reassign" && (!options.isSuccess || !assigned))}>
              {actionLabel[editing.action]} task
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>}
      </li>
    })}</ol>
    {record.history.length > 0 && <details className="rounded-lg border p-3">
      <summary className="cursor-pointer font-medium">Clearance history</summary>
      <ul className="mt-2 space-y-2 text-sm">{record.history.map((event, index) => <li key={index}>
        {record.tasks.find(task => task.id === event.taskId)?.name ?? "Offboarding"} · {event.action} · {new Date(event.atUtc).toLocaleString()}
        {event.remarks && <div className="text-muted-foreground">{event.remarks}</div>}
      </li>)}</ul>
    </details>}
  </section>
}
