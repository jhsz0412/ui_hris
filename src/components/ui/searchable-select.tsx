import { Combobox } from "@base-ui/react/combobox"
import { Check, ChevronDown, X } from "lucide-react"
import { useRef } from "react"
import { Input } from "@/components/ui/input"

export type SearchableSelectOption = { value: string; label: string }

type SearchableSelectProps = {
  id: string
  options: SearchableSelectOption[]
  value: string
  onValueChange: (value: string) => void
  onBlur?: () => void
  ref?: React.Ref<HTMLInputElement>
  placeholder: string
  emptyMessage: string
  invalid?: boolean
  disabled?: boolean
}

const controlClass = "flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"

export function SearchableSelect({ id, options, value, onValueChange, onBlur, ref, placeholder, emptyMessage,
  invalid, disabled }: SearchableSelectProps) {
  const inputGroupRef = useRef<HTMLDivElement>(null)
  return <Combobox.Root items={options} value={options.find(option => option.value === value) ?? null}
    isItemEqualToValue={(option, selected) => option.value === selected.value}
    onValueChange={option => onValueChange(option?.value ?? "")} disabled={disabled} autoHighlight>
    <Combobox.InputGroup ref={inputGroupRef} className="relative">
      <Combobox.Input render={<Input className="pr-16" />} ref={ref} id={id} placeholder={placeholder}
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
            {(option: SearchableSelectOption) => <Combobox.Item key={option.value} value={option}
              className="flex cursor-default items-center gap-2 rounded-md px-2.5 py-2 text-sm data-highlighted:bg-muted">
              <span className="min-w-0 flex-1 wrap-break-word">{option.label}</span>
              <Combobox.ItemIndicator><Check size={15} className="text-primary" aria-hidden="true" /></Combobox.ItemIndicator>
            </Combobox.Item>}
          </Combobox.List>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
}
