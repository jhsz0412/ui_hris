import { DialogActions } from "@/components/ui/dialog-actions"
import { useState, type FormEvent } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { FormField, Label } from "@/components/ui/form-field"
import Dialog from "@/components/ui/dialog"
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

  return <Dialog title={title} description={section ? "Update section details and ordering." : "Create a new sidebar section."} onClose={onClose} size="lg">
    <form className="space-y-4" onSubmit={submit}>
      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Details</h3>
          <p className="text-xs text-muted-foreground">Group a set of sidebar items under one heading.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Section code" htmlFor="section-code">
            <Input id="section-code" value={code} onChange={event => setCode(event.target.value)}
              placeholder="e.g. workspace" disabled={save.isPending}/>
          </FormField>
          <FormField label="Section label" htmlFor="section-label">
            <Input id="section-label" value={label} onChange={event => setLabel(event.target.value)}
              disabled={save.isPending}/>
          </FormField>
        </div>
        <FormField label="Description" htmlFor="section-description">
          <Input id="section-description" value={description} onChange={event => setDescription(event.target.value)}
            disabled={save.isPending}/>
        </FormField>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Ordering</h3>
          <p className="text-xs text-muted-foreground">Lower numbers appear first in the sidebar.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
          <FormField label="Sort order" htmlFor="section-sort">
            <Input id="section-sort" type="number" min={0} value={sortOrder}
              onChange={event => setSortOrder(event.target.value)} disabled={save.isPending}/>
          </FormField>
          <Label htmlFor="section-active" className="mb-0 flex h-8 items-center gap-2 font-normal">
            <Checkbox id="section-active" checked={isActive} onChange={event => setIsActive(event.target.checked)}
              disabled={save.isPending}/> Active
          </Label>
        </div>
      </section>

      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : section ? "Save section" : "Create section"}
        </Button>
      </DialogActions>
    </form>
  </Dialog>
}
