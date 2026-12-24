import { useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import Modal from "@/features/navigation/components/Modal"
import { createMenuSection, updateMenuSection } from "@/features/navigation/api/navigation-api"
import { navigationKeys } from "@/features/navigation/hooks/use-navigation"
import type { MenuSection } from "@/features/navigation/schemas/navigation-schema"

export default function SectionFormDialog({ section, onClose, onSaved }: {
  section?: MenuSection
  onClose: () => void
  onSaved?: (section: MenuSection) => void
}) {
  const queryClient = useQueryClient()
  const [code, setCode] = useState(section?.code ?? "")
  const [label, setLabel] = useState(section?.label ?? "")
  const [description, setDescription] = useState(section?.description ?? "")
  const [sortOrder, setSortOrder] = useState(String(section?.sortOrder ?? 10))
  const [isActive, setIsActive] = useState(section?.isActive ?? true)
  const [validation, setValidation] = useState("")
  const title = section ? "Edit menu section" : "New menu section"

  const save = useMutation({
    mutationFn: () => {
      const order = Number(sortOrder)
      if (!code.trim() || !label.trim()) throw new Error("Section code and label are required.")
      if (!Number.isInteger(order) || order < 0) throw new Error("Sort order must be a non-negative whole number.")
      const values = {
        code: code.trim(),
        label: label.trim(),
        description: description.trim() || null,
        sortOrder: order,
        isActive,
        ...(section ? { rowVersion: section.rowVersion } : {}),
      }
      return section ? updateMenuSection(section.id, values) : createMenuSection(values)
    },
    onSuccess: created => {
      void queryClient.invalidateQueries({ queryKey: navigationKeys.all })
      onSaved?.(created)
      onClose()
    },
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setValidation("")
    save.mutate()
  }
  const error = validation || save.error?.message

  return <Modal title={title} onClose={onClose} size="lg">
    <form className="space-y-4" onSubmit={submit}>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Details</h3>
          <p className="text-xs text-slate-500">Group a set of sidebar items under one heading.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="section-code">Section code</label>
            <Input id="section-code" value={code} onChange={event => setCode(event.target.value)}
              placeholder="e.g. workspace" disabled={save.isPending}/>
          </div>
          <div>
            <label htmlFor="section-label">Section label</label>
            <Input id="section-label" value={label} onChange={event => setLabel(event.target.value)}
              disabled={save.isPending}/>
          </div>
        </div>
        <div>
          <label htmlFor="section-description">Description</label>
          <Input id="section-description" value={description} onChange={event => setDescription(event.target.value)}
            disabled={save.isPending}/>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-800">Ordering</h3>
          <p className="text-xs text-slate-500">Lower numbers appear first in the sidebar.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <div>
            <label htmlFor="section-sort">Sort order</label>
            <Input id="section-sort" type="number" min={0} value={sortOrder}
              onChange={event => setSortOrder(event.target.value)} disabled={save.isPending}/>
          </div>
          <label className="mb-0 flex h-8 items-center gap-2 text-sm font-normal">
            <input type="checkbox" checked={isActive} onChange={event => setIsActive(event.target.checked)}
              disabled={save.isPending}/> Active
          </label>
        </div>
      </section>

      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : section ? "Save section" : "Create section"}
        </Button>
      </div>
    </form>
  </Modal>
}
