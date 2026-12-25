import { useMemo } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { FormField, Label } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { createDepartment, updateDepartment } from "@/features/organization/departments/api/department-api"
import { departmentsQueryKey } from "@/features/organization/departments/hooks/use-departments"
import {
  departmentFormSchema,
  type Department,
  type DepartmentFormInput,
  type DepartmentPayload,
} from "@/features/organization/departments/schemas/department-schema"
import { getEmployees } from "@/features/organization/employees/api/employee-api"

function collectDescendantIds(departments: Department[], rootId: string): Set<string> {
  const childrenByParent = new Map<string, string[]>()
  for (const department of departments) {
    if (!department.parentDepartmentId) continue
    const list = childrenByParent.get(department.parentDepartmentId) ?? []
    list.push(department.id)
    childrenByParent.set(department.parentDepartmentId, list)
  }
  const descendants = new Set<string>()
  const stack = [...(childrenByParent.get(rootId) ?? [])]
  while (stack.length) {
    const id = stack.pop()!
    if (descendants.has(id)) continue
    descendants.add(id)
    stack.push(...(childrenByParent.get(id) ?? []))
  }
  return descendants
}

export default function DepartmentFormDialog({ department, departments, onClose, onSaved }: {
  department?: Department
  departments: Department[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const canReadEmployees = usePermission("employees.read")
  const employees = useQuery({
    queryKey: ["organization", "employees"],
    queryFn: ({ signal }) => getEmployees(signal),
    enabled: canReadEmployees,
    retry: false,
  })

  const parentOptions = useMemo(() => {
    const excluded = department ? collectDescendantIds(departments, department.id) : new Set<string>()
    if (department) excluded.add(department.id)
    return departments.filter(item =>
      !excluded.has(item.id) &&
      // Inactive departments are kept only when they are already the current parent.
      (item.isActive || item.id === department?.parentDepartmentId))
  }, [department, departments])

  const { register, handleSubmit, formState: { errors } } = useForm<DepartmentFormInput>({
    resolver: zodResolver(departmentFormSchema),
    defaultValues: {
      code: department?.code ?? "",
      name: department?.name ?? "",
      description: department?.description ?? "",
      parentDepartmentId: department?.parentDepartmentId ?? "",
      departmentHeadEmployeeId: department?.departmentHeadEmployeeId ?? "",
      isActive: department?.isActive ?? true,
      sortOrder: department?.sortOrder ?? 0,
    },
  })

  const save = useMutation({
    mutationFn: (values: DepartmentPayload) =>
      department ? updateDepartment(department.id, values) : createDepartment(values),
    onSuccess: created => {
      void queryClient.invalidateQueries({ queryKey: departmentsQueryKey })
      onSaved(department ? "Department updated." : `Department "${created.name}" created.`)
      onClose()
    },
  })
  const saving = save.isPending

  async function submit(values: DepartmentFormInput) {
    const payload: DepartmentPayload = {
      code: values.code.trim(),
      name: values.name.trim(),
      description: values.description.trim() || null,
      parentDepartmentId: values.parentDepartmentId || null,
      departmentHeadEmployeeId: values.departmentHeadEmployeeId || null,
      isActive: values.isActive,
      sortOrder: values.sortOrder,
      ...(department ? { rowVersion: department.rowVersion } : {}),
    }
    try {
      await save.mutateAsync(payload)
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  return <Dialog
    title={department ? "Edit department" : "New department"}
    description={department
      ? "Update department details, hierarchy, head assignment and status."
      : "Create a department in the organizational hierarchy."}
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Department details</h3>
          <p className="text-xs text-muted-foreground">Use a unique code and a clear display name.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <FormField label="Department code" htmlFor="department-code" error={errors.code?.message} required>
            <Input id="department-code" placeholder="e.g. IT" autoComplete="off" disabled={saving} {...register("code")}/>
          </FormField>
          <FormField label="Department name" htmlFor="department-name" error={errors.name?.message} required>
            <Input id="department-name" placeholder="e.g. Information Technology" disabled={saving} {...register("name")}/>
          </FormField>
        </div>
        <FormField label="Description" htmlFor="department-description" error={errors.description?.message}>
          <textarea
            id="department-description"
            rows={3}
            maxLength={500}
            disabled={saving}
            placeholder="Purpose, responsibilities and scope of the department."
            className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30"
            {...register("description")}
          />
        </FormField>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Hierarchy and leadership</h3>
          <p className="text-xs text-muted-foreground">Parents must be active and cannot create a reporting loop.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Parent department" htmlFor="department-parent" error={errors.parentDepartmentId?.message}
            description="Leave blank for a top-level department.">
            <Select id="department-parent" disabled={saving} {...register("parentDepartmentId")}>
              <option value="">No parent (top level)</option>
              {parentOptions.map(item => (
                <option key={item.id} value={item.id}>
                  {item.code ? `${item.code} · ` : ""}{item.name}{item.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Department head" htmlFor="department-head" error={errors.departmentHeadEmployeeId?.message}
            description={canReadEmployees
              ? "The server only accepts active, non-archived employees."
              : "Selecting an employee requires employees.read; enter the employee ID instead."}>
            {canReadEmployees && employees.data ? (
              <Select id="department-head" disabled={saving} {...register("departmentHeadEmployeeId")}>
                <option value="">No department head</option>
                {employees.data.map(employee => (
                  <option key={employee.id} value={employee.id}>
                    {employee.employeeNumber} · {employee.firstName} {employee.lastName}
                  </option>
                ))}
              </Select>
            ) : (
              <Input id="department-head" placeholder="Employee GUID (optional)" disabled={saving} {...register("departmentHeadEmployeeId")}/>
            )}
          </FormField>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Display and status</h3>
          <p className="text-xs text-muted-foreground">Lower sort numbers appear first. Inactive departments stay in history.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <FormField label="Sort order" htmlFor="department-sort" error={errors.sortOrder?.message}>
            <Input id="department-sort" type="number" min={0} disabled={saving}
              {...register("sortOrder", { valueAsNumber: true })}/>
          </FormField>
          <Label htmlFor="department-active" className="mb-0 flex h-8 items-center gap-2 font-normal">
            <Checkbox id="department-active" disabled={saving} {...register("isActive")}/> Active department
          </Label>
        </div>
      </section>

      {save.error && <Alert variant="destructive">{save.error.message}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : department ? "Save department" : "Create department"}
        </Button>
      </div>
    </form>
  </Dialog>
}
