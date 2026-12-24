import { useState } from "react"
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
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-xl font-semibold">Live navigation</h2>
        <p className="text-sm text-slate-600">Reflects the saved menu configuration for your current permissions.</p>
      </div>
      {live.isPending ? <p role="status">Loading live navigation…</p> :
        live.isError ? <div className="space-y-2">
          <p role="alert">{live.error.message}</p>
          <button type="button" className="text-sm underline" onClick={() => live.refetch()}>Retry</button>
        </div> :
          <PreviewTree sections={live.data ?? []}/>}
    </section>

    {canPreview && <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-xl font-semibold">Role preview</h2>
        <p className="text-sm text-slate-600">Select one or more roles to preview the menu they would receive.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.roles.map(role => {
          const selected = selectedRoles.includes(role.id)
          return <label key={role.id} className={cn(
            "mb-0 flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-normal transition-colors",
            selected ? "border-teal-500 bg-teal-50/60" : "border-slate-200 bg-white hover:border-slate-300",
          )}>
            <input type="checkbox" checked={selected} onChange={() => toggleRole(role.id)}
              aria-label={`Preview role ${role.name}`}/>
            <span className="font-medium text-slate-800">{role.name}</span>
            {role.isSystemRole && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">System</span>}
            <span className="ml-auto text-xs text-slate-500">{role.permissionCodes.length} permissions</span>
          </label>
        })}
      </div>
      {!options.roles.length && <p role="status">No active roles are available to preview.</p>}
      {!selectedRoles.length ? <p role="status">Select at least one role to preview its navigation.</p> :
        preview.isPending ? <p role="status">Building role preview…</p> :
          preview.isError ? <p role="alert">{preview.error.message}</p> :
            preview.data && <>
              <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p><span className="font-medium">Roles:</span> {preview.data.roles.join(", ")}</p>
                <p className="break-words"><span className="font-medium">Effective permissions:</span> {preview.data.permissions.length ? preview.data.permissions.join(", ") : "None"}</p>
              </div>
              <PreviewTree sections={preview.data.sections}/>
            </>}
    </section>}
  </div>
}
