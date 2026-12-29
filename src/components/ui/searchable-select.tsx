import { Combobox } from "@base-ui/react/combobox"
import { Check, ChevronDown, X } from "lucide-react"
import { useRef, useState } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export type SearchableSelectOption = { value: string; label: string; disabled?: boolean }

type SearchableSelectProps = {
  id?: string
  "aria-label"?: string
  className?: string
  inputClassName?: string
  options?: readonly SearchableSelectOption[]
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  onSearchChange?: (query: string) => void
  selectedLabel?: string
  onBlur?: () => void
  ref?: React.Ref<HTMLInputElement>
  placeholder?: string
  emptyMessage?: string
  name?: string
  required?: boolean
  invalid?: boolean
  disabled?: boolean
}

const controlClass = "flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
const noOptions: readonly SearchableSelectOption[] = []
const sameOption = (option: SearchableSelectOption, selected: SearchableSelectOption) => option.value === selected.value
const optionLabel = (option: SearchableSelectOption) => option.label.trim()

function SelectParts({ id, "aria-label": label, className, inputClassName, onBlur, ref,
  placeholder = "Search options", emptyMessage = "No matching options.", invalid }: SearchableSelectProps) {
  const inputGroupRef = useRef<HTMLDivElement>(null)
  return <>
    <Combobox.InputGroup ref={inputGroupRef} className={cn("relative min-w-0", className)}>
      <Combobox.Input render={<Input className={cn("pr-16", inputClassName)} />} ref={ref} id={id} aria-label={label} placeholder={placeholder}
        aria-invalid={invalid || undefined} onBlur={onBlur} />
      <div className="absolute inset-y-0 right-1.5 flex items-center gap-1">
        <Combobox.Clear aria-label="Clear selection" className={controlClass}><X size={14} aria-hidden="true" /></Combobox.Clear>
        <Combobox.Trigger aria-label="Show options" className={controlClass}><ChevronDown size={15} aria-hidden="true" /></Combobox.Trigger>
      </div>
    </Combobox.InputGroup>
    <Combobox.Portal container={inputGroupRef}>
      <Combobox.Positioner positionMethod="fixed" sideOffset={4} align="start" className="z-50 w-(--anchor-width)">
        <Combobox.Popup className="max-h-[min(16rem,var(--available-height))] overflow-auto overscroll-contain rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg">
          <Combobox.Empty className="border-0 bg-transparent p-0 text-muted-foreground">
            <span className="block px-2.5 py-2">{emptyMessage}</span>
          </Combobox.Empty>
          <Combobox.List>
            {(option: SearchableSelectOption) => <Combobox.Item key={option.value} value={option} disabled={option.disabled}
              className="flex cursor-default items-center gap-2 rounded-md px-2.5 py-2 text-sm data-highlighted:bg-muted data-disabled:opacity-50">
              <span className="min-w-0 flex-1 wrap-break-word">{optionLabel(option)}</span>
              <Combobox.ItemIndicator><Check size={15} className="text-primary" aria-hidden="true" /></Combobox.ItemIndicator>
            </Combobox.Item>}
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </>
}

export function SearchableSelect({ options = noOptions, value, defaultValue = "", onValueChange, onSearchChange,
  selectedLabel, disabled, name, required, ...parts }: SearchableSelectProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue)
  const selected = value ?? uncontrolledValue
  const selectedOption = selected ? options.find(option => option.value === selected) ?? { value: selected, label: selectedLabel ?? "Unavailable" } : null
  return <Combobox.Root items={options} value={selectedOption} isItemEqualToValue={sameOption} disabled={disabled}
    itemToStringLabel={optionLabel} name={name} required={required && !disabled} autoHighlight filter={onSearchChange ? null : undefined}
    onInputValueChange={(query, details) => {
      if (details.reason === "input-change" || details.reason === "input-clear") onSearchChange?.(query)
    }} onOpenChange={open => { if (!open) onSearchChange?.("") }} onValueChange={option => {
      const next = option?.value ?? ""
      if (value === undefined) setUncontrolledValue(next)
      onValueChange?.(next)
    }}>
    <SelectParts {...parts} />
  </Combobox.Root>
}

export function SearchableMultiSelect({ options = noOptions, value, onValueChange, disabled, ...parts }:
  Omit<SearchableSelectProps, "value" | "defaultValue" | "onValueChange"> & {
    value: string[]; onValueChange: (value: string[]) => void
  }) {
  const selected = value.map(id => options.find(option => option.value === id) ?? { value: id, label: "Unavailable" })
  return <div className="space-y-2">
    <Combobox.Root items={options} value={selected} isItemEqualToValue={sameOption} itemToStringLabel={optionLabel} disabled={disabled} multiple autoHighlight
      onValueChange={items => onValueChange(items.map(item => item.value))}>
      <SelectParts {...parts} />
    </Combobox.Root>
    {selected.length > 0 && <ul aria-label="Selected options" className="flex max-h-32 flex-wrap gap-1.5 overflow-auto">
      {selected.map(option => <li key={option.value} className="flex items-center gap-1 rounded-md bg-muted px-2 text-sm">
        {option.label}
        <button type="button" className={controlClass} disabled={disabled} aria-label={`Remove ${option.label}`}
          onClick={() => onValueChange(value.filter(id => id !== option.value))}><X size={14} aria-hidden="true" /></button>
      </li>)}
    </ul>}
  </div>
}
