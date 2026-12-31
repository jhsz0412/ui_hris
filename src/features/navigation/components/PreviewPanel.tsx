import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useState } from "react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/form-field"
import { cn } from "@/lib/utils"
import { useNavigationPreview, useNavigationTree } from "@/features/navigation/hooks/use-navigation"
import type { NavigationOptions } from "@/features/navigation/schemas/navigation-schema"
import PreviewTree from "@/features/navigation/components/PreviewTree"

export default function PreviewPanel({ options, canPreview }: { options: NavigationOptions; canPreview: boolean }) {
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const live = useNavigationTree(true)
  const preview = useNavigationPreview(selectedRoles, canPreview)

  function toggleRole(id: string) {
    setSelectedRoles(current => current.includes(id) ? current.filter(roleId => roleId !== id) : [...current, id])
  }

  return <div className="space-y-6">
    <section className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-xl font-semibold text-foreground">Live navigation</h2>
        <p className="text-sm text-muted-foreground">Reflects the saved menu configuration for your current permissions.</p>
      </div>
      {live.isPending ? <LoadingState className="p-0">Loading live navigation…</LoadingState> :
        live.isError ? <div className="space-y-3">
          <Alert variant="destructive">{live.error.message}</Alert>
          <Button type="button" variant="outline" size="sm" onClick={() => live.refetch()}
            disabled={live.isFetching}>Retry</Button>
        </div> :
          <PreviewTree sections={live.data ?? []}/>}
    </section>

    {canPreview && <section className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-xl font-semibold text-foreground">Role preview</h2>
        <p className="text-sm text-muted-foreground">Select one or more roles to preview the menu they would receive.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.roles.map(role => {
          const selected = selectedRoles.includes(role.id)
          return <Label key={role.id} className={cn(
            "mb-0 flex cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-sm font-normal transition-colors",
            selected ? "border-primary/60 bg-accent" : "border-border bg-card hover:border-input",
          )}>
            <Checkbox checked={selected} onChange={() => toggleRole(role.id)}
              aria-label={`Preview role ${role.name}`}/>
            <span className="font-medium text-foreground">{role.name}</span>
            {role.isSystemRole && <Badge variant="muted" className="text-[10px]">System</Badge>}
            <span className="ml-auto text-xs text-muted-foreground">{role.permissionCodes.length} permissions</span>
          </Label>
        })}
      </div>
      {!options.roles.length && <p role="status">No active roles are available to preview.</p>}
      {!selectedRoles.length ? <p role="status">Select at least one role to preview its navigation.</p> :
        preview.isPending ? <p role="status">Building role preview…</p> :
          preview.isError ? <ErrorState className="p-4" message={preview.error.message} onRetry={() => void preview.refetch()} /> :
            preview.data && <>
              <div className="space-y-1 rounded-lg border border-border bg-muted/60 p-3 text-sm">
                <p><span className="font-medium text-foreground">Roles:</span> {preview.data.roles.join(", ")}</p>
                <p className="break-words"><span className="font-medium text-foreground">Effective permissions:</span> {preview.data.permissions.length ? preview.data.permissions.join(", ") : "None"}</p>
              </div>
              <PreviewTree sections={preview.data.sections}/>
            </>}
    </section>}
  </div>
}
