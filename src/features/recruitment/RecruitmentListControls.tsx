import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Select } from "@/components/ui/select"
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
    <Select id={id} required={!optional} value={value} onChange={event => change(event.target.value)}>
      <option value="">{optional ? "None" : "Select"}</option>
      {value && !options.some(x => x.id === value) && <option value={value} disabled>Unavailable</option>}
      {options.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
    </Select>
  </FormField>
}
