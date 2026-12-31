import { Pager } from "@/components/ui/pager"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { FormField } from "@/components/ui/form-field"
import type { Option } from "./manpower-api"

export function RecruitmentPages({ page, size, canAdvance, onChange }: {
  page: number; size: number; canAdvance: boolean; onChange: (page: number) => void
}) {
  if (page === 0 && !canAdvance) return null
  return <Pager className="p-4" canPrevious={page > 0} canNext={canAdvance}
    onPrevious={() => onChange(page - 1)} onNext={() => onChange(page + 1)}>Page {page + 1} · {size} items per page</Pager>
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
