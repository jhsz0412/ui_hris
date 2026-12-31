import { cn } from "@/lib/utils"

/** Switches between a few views or filters of the same page. */
export function SegmentedControl<T extends string>({ label, value, options, onChange, className }: {
  label: string
  value: T
  options: readonly { value: T; label: React.ReactNode }[]
  onChange: (value: T) => void
  className?: string
}) {
  return <div role="group" aria-label={label} className={cn("inline-flex max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1", className)}>
    {options.map(option => <button key={option.value} type="button" aria-pressed={option.value === value}
      onClick={() => onChange(option.value)}
      className={cn(
        "min-h-7 rounded-md px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
        option.value === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}>{option.label}</button>)}
  </div>
}
