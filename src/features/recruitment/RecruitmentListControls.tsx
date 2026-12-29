import { SearchableSelect } from "@/components/ui/searchable-select"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import type { Option } from "./manpower-api"

export function RecruitmentPages({ page, size, canAdvance, onChange }: {
  page: number; size: number; canAdvance: boolean; onChange: (page: number) => void
}) {
  if (page === 0 && !canAdvance) return null
  return <nav aria-label="Pages" className="flex items-center justify-between gap-3 p-4 text-sm">
    <Button variant="outline" type="button" disabled={page === 0} onClick={() => onChange(page - 1)}>Previous</Button>
    <span aria-live="polite">Page {page + 1} · {size} items per page</span>
    <Button variant="outline" type="button" disabled={!canAdvance} onClick={() => onChange(page + 1)}>Next</Button>
  </nav>
}

export function RecruitmentChoice({ id, label, value, options, change, optional }: {
  id: string; label: string; value: string; options: Option[]; change: (value: string) => void; optional?: boolean
}) {
  return <FormField label={label} htmlFor={id} required={!optional}>
    <SearchableSelect id={id} required={!optional} value={value} onValueChange={nextValue => change(nextValue)}
      placeholder={optional ? "None" : "Select"}
      options={[
        ...(value && !options.some(x => x.id === value) ? [{ value: value, label: "Unavailable", disabled: true }] : []),
        ...options.map(x => ({ value: x.id, label: x.name })),
      ]} />
  </FormField>
}
