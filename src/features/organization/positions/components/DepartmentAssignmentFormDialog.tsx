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
import { getDepartments } from "@/features/organization/departments/api/department-api"
import { departmentsQueryKey } from "@/features/organization/departments/hooks/use-departments"
import {
  createDepartmentPosition,
  updateDepartmentPosition,
} from "@/features/organization/positions/api/department-position-api"
import {
  departmentPositionsQueryKey,
  positionsQueryKey,
} from "@/features/organization/positions/hooks/query-keys"
import {
  departmentPositionFormSchema,
  type DepartmentPosition,
  type DepartmentPositionFormInput,
  type DepartmentPositionPayload,
} from "@/features/organization/positions/schemas/department-position-schema"
import type { Position } from "@/features/organization/positions/schemas/position-schema"

export default function DepartmentAssignmentFormDialog({ assignment, positions, onClose, onSaved }: {
  assignment?: DepartmentPosition
  positions: Position[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const canReadDepartments = usePermission("departments.read")
  const departments = useQuery({
    queryKey: departmentsQueryKey,
    queryFn: ({ signal }) => getDepartments(signal),
    enabled: canReadDepartments,
    retry: false,
  })
  const pairLocked = assignment ? assignment.totalEmployeeCount > 0 : false

  const departmentOptions = useMemo(
    () => (departments.data ?? []).filter(department =>
      department.isActive || department.id === assignment?.departmentId),
    [departments.data, assignment?.departmentId],
  )
  const positionOptions = useMemo(
    () => positions.filter(position => position.isActive || position.id === assignment?.positionId),
    [positions, assignment?.positionId],
  )

  const { register, handleSubmit, formState: { errors } } = useForm<DepartmentPositionFormInput>({
    resolver: zodResolver(departmentPositionFormSchema),
    defaultValues: {
      departmentId: assignment?.departmentId ?? "",
      positionId: assignment?.positionId ?? "",
      authorizedHeadcount: assignment?.authorizedHeadcount != null ? String(assignment.authorizedHeadcount) : "",
      isActive: assignment?.isActive ?? true,
    },
  })

  const save = useMutation({
    mutationFn: (values: DepartmentPositionPayload) =>
      assignment ? updateDepartmentPosition(assignment.id, values) : createDepartmentPosition(values),
    onSuccess: created => {
      void queryClient.invalidateQueries({ queryKey: departmentPositionsQueryKey })
      void queryClient.invalidateQueries({ queryKey: positionsQueryKey })
      onSaved(assignment
        ? "Department assignment updated."
        : `Position "${created.positionTitle}" assigned to ${created.departmentName}.`)
      onClose()
    },
  })
  const saving = save.isPending

  async function submit(values: DepartmentPositionFormInput) {
    const payload: DepartmentPositionPayload = {
      departmentId: values.departmentId.trim(),
      positionId: values.positionId.trim(),
      authorizedHeadcount: values.authorizedHeadcount.trim() === "" ? null : Number(values.authorizedHeadcount),
      isActive: values.isActive,
      ...(assignment ? { rowVersion: assignment.rowVersion } : {}),
    }
    try {
      await save.mutateAsync(payload)
    } catch {
      // Mutation errors are shown in the alert below.
    }
  }

  const title = assignment ? "Edit department assignment" : "New department assignment"
  const description = assignment
    ? "Update the department, position, authorized headcount or status."
    : "Make a position available within a department."

  if (canReadDepartments && departments.isPending) {
    return <Dialog title={title} description={description} onClose={onClose} size="lg">
      <p role="status">Loading departments…</p>
    </Dialog>
  }

  const hasDepartmentSelect = canReadDepartments && departments.data

  return <Dialog
    title={title}
    description={description}
    onClose={() => { if (!saving) onClose() }}
    size="lg"
  >
    <form className="space-y-4" onSubmit={handleSubmit(submit)}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Department and position</h3>
          <p className="text-xs text-muted-foreground">A position can be assigned to a department only once. Both must be active.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Department" htmlFor="assignment-department" error={errors.departmentId?.message} required
            description={pairLocked
              ? "Department and position are locked because employee records reference this assignment."
              : hasDepartmentSelect
                ? "Only active departments can receive new assignments."
                : undefined}>
            {hasDepartmentSelect ? (
              <Select id="assignment-department" disabled={saving || pairLocked} {...register("departmentId")}>
                <option value="">Select a department</option>
                {departmentOptions.map(department => (
                  <option key={department.id} value={department.id}>
                    {department.code ? `${department.code} · ` : ""}{department.name}{department.isActive ? "" : " (inactive)"}
                  </option>
                ))}
              </Select>
            ) : (
              <Input id="assignment-department" placeholder="Department GUID" autoComplete="off"
                disabled={saving || pairLocked} {...register("departmentId")}/>
            )}
          </FormField>
          <FormField label="Position" htmlFor="assignment-position" error={errors.positionId?.message} required
            description="Only active positions can be assigned.">
            <Select id="assignment-position" disabled={saving || pairLocked} {...register("positionId")}>
              <option value="">Select a position</option>
              {positionOptions.map(position => (
                <option key={position.id} value={position.id}>
                  {position.code ? `${position.code} · ` : ""}{position.title}{position.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
        {canReadDepartments && departments.isError && (
          <Alert variant="destructive">
            {departments.error.message} Enter the department ID manually instead.
          </Alert>
        )}
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Headcount and status</h3>
          <p className="text-xs text-muted-foreground">Authorized headcount is optional. When set, new employee assignments cannot exceed it.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <FormField label="Authorized headcount" htmlFor="assignment-headcount" error={errors.authorizedHeadcount?.message}
            description="Leave blank for no limit.">
            <Input id="assignment-headcount" type="number" min={0} max={100000} step={1}
              placeholder="No limit" disabled={saving} {...register("authorizedHeadcount")}/>
          </FormField>
          <Label htmlFor="assignment-active" className="mb-0 flex h-8 items-center gap-2 font-normal">
            <Checkbox id="assignment-active" disabled={saving} {...register("isActive")}/> Active assignment
          </Label>
        </div>
        <p className="text-xs text-muted-foreground">
          Inactive assignments remain in history and cannot be used for new employee assignments.
        </p>
      </section>

      {save.error && <Alert variant="destructive">{save.error.message}</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : assignment ? "Save assignment" : "Create assignment"}
        </Button>
      </div>
    </form>
  </Dialog>
}
