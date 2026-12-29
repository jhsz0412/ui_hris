import { Controller, type Control, type FieldPathByValue, type FieldValues } from "react-hook-form"
import { SearchableSelect } from "@/components/ui/searchable-select"

export function FormSearchableSelect<T extends FieldValues, TContext, TOutput>({ control, name, onSelection, ...props }:
  Omit<React.ComponentProps<typeof SearchableSelect>, "name" | "value" | "defaultValue" | "onValueChange" | "onBlur" | "ref"> & {
    control: Control<T, TContext, TOutput>
    name: FieldPathByValue<T, string | null | undefined>
    onSelection?: (value: string) => void
  }) {
  return <Controller control={control} name={name} render={({ field, fieldState }) => (
    <SearchableSelect {...props} ref={field.ref} value={String(field.value ?? "")}
      onValueChange={value => { field.onChange(value); onSelection?.(value) }} onBlur={field.onBlur} invalid={fieldState.invalid} />
  )} />
}
