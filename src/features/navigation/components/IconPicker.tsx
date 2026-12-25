import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/form-field"
import { SearchInput } from "@/components/ui/search-input"
import DynamicIcon from "@/features/navigation/components/DynamicIcon"
import { allNavigationIconNames } from "@/features/navigation/components/icon-registry"

const visibleLimit = 120

export default function IconPicker({ value, onChange, label = "Icon" }: {
  value: string
  onChange: (value: string) => void
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    return allNavigationIconNames.filter(name => name.toLowerCase().includes(term))
  }, [query])
  const shown = filtered.slice(0, visibleLimit)
  const previewIcon = value || "Circle"

  return <div>
    <Label htmlFor="icon-name" className="mb-1">{label}</Label>
    <div className="flex gap-2">
      <Input id="icon-name" aria-label="Icon name" value={value} onChange={event => onChange(event.target.value)}
        placeholder="PascalCase Lucide icon"/>
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(current => !current)}>
        Choose icon
      </Button>
    </div>
    <p className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-muted text-primary">
        <DynamicIcon name={previewIcon} size={15}/>
      </span>
      Preview: {previewIcon}
    </p>
    {open && <div className="mt-2 rounded-xl border border-border bg-muted p-3">
      <SearchInput label="Search icons" placeholder="Search all Lucide icons" value={query}
        onChange={setQuery} inputClassName="h-8 bg-card"/>
      <p className="mt-2 text-xs text-muted-foreground">
        Showing {shown.length} of {filtered.length} icons ({allNavigationIconNames.length} installed)
      </p>
      <div role="listbox" aria-label="Icons" className="mt-2 grid max-h-56 grid-cols-3 gap-1 overflow-y-auto sm:grid-cols-5">
        {shown.map(name => <button key={name} type="button" aria-label={name} title={name}
          aria-pressed={value === name}
          onClick={() => { onChange(name); setOpen(false); setQuery("") }}
          className={`flex flex-col items-center gap-1 rounded-lg border bg-card px-1 py-2 text-[10px] transition-colors ${value === name
            ? "border-primary bg-accent text-accent-foreground"
            : "border-border hover:border-primary/60 hover:bg-accent/50"}`}>
          <DynamicIcon name={name} size={18}/>
          <span className="w-full truncate text-center">{name}</span>
        </button>)}
      </div>
      {!filtered.length && <p role="status" className="mt-2">No icons match your search.</p>}
    </div>}
  </div>
}
