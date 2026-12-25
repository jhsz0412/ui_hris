import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export function SearchInput({
  id,
  value,
  onChange,
  label,
  placeholder,
  className,
  inputClassName,
}: {
  id?: string
  value: string
  onChange: (value: string) => void
  label: string
  placeholder?: string
  className?: string
  inputClassName?: string
}) {
  return (
    <div className={cn("relative", className)}>
      <Search
        size={17}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        id={id}
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        onChange={event => onChange(event.target.value)}
        className={cn("h-10 pl-10", inputClassName)}
      />
    </div>
  )
}
