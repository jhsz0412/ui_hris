import { useState, type CSSProperties, type ReactNode } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"
import { Select } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export function DirectorySurface({ title, summary, toolbar, children, footer }: {
  title: string
  summary?: ReactNode
  toolbar?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return <section aria-label={title} className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border px-5 py-5 sm:px-6">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {summary && <p className="mt-0.5 text-sm text-muted-foreground" aria-live="polite">{summary}</p>}
      </div>
      {toolbar && <div className="flex w-full min-w-0 flex-wrap items-end gap-2 xl:w-auto">{toolbar}</div>}
    </div>
    {children}
    {footer && <div className="border-t border-border px-5 py-3 sm:px-6">{footer}</div>}
  </section>
}

export type DirectoryColumn<T> = {
  key: string
  label: string
  cell: (item: T) => ReactNode
  width?: string
  primary?: boolean
  actions?: boolean
  /** Makes the column sortable. Only for lists that are fully loaded, never one server page. */
  sortValue?: (item: T) => string | number
}

/** A labelled list on small screens, with aligned columns when space permits. */
export function DirectoryRows<T extends { id: string }>({ rows, columns, label }: {
  rows: T[]
  columns: DirectoryColumn<T>[]
  label: string
}) {
  const gridStyle = {
    "--directory-columns": columns.map(column => column.width ?? (column.primary ? "minmax(0,1fr)" : "8rem")).join(" "),
  } as CSSProperties
  const [sort, setSort] = useState<{ key: string; descending: boolean }>()
  const sortable = columns.filter(column => column.sortValue)
  const sortColumn = sortable.find(column => column.key === sort?.key)
  const ordered = sortColumn?.sortValue ? [...rows].sort((a, b) => {
    const left = sortColumn.sortValue!(a)
    const right = sortColumn.sortValue!(b)
    const result = typeof left === "number" && typeof right === "number"
      ? left - right : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" })
    return sort?.descending ? -result : result
  }) : rows
  const toggle = (key: string) => setSort(current => current?.key !== key ? { key, descending: false }
    : current.descending ? undefined : { key, descending: true })

  return <div style={gridStyle}>
    {sortable.length > 0 && <div className="flex items-center gap-2 border-b border-border px-5 py-2 xl:hidden">
      <Select aria-label={`Sort ${label}`} className="w-full sm:w-64" value={sort ? `${sort.key}:${sort.descending ? "desc" : "asc"}` : ""}
        onChange={event => {
          const [key, direction] = event.target.value.split(":")
          setSort(key ? { key, descending: direction === "desc" } : undefined)
        }}>
        <option value="">Default order</option>
        {sortable.flatMap(column => [
          <option key={column.key + ":asc"} value={column.key + ":asc"}>{column.label} (ascending)</option>,
          <option key={column.key + ":desc"} value={column.key + ":desc"}>{column.label} (descending)</option>,
        ])}
      </Select>
    </div>}
    <div aria-hidden={sortable.length ? undefined : true} className="hidden gap-4 bg-muted/40 px-6 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:grid xl:grid-cols-[var(--directory-columns)]">
      {columns.map(column => {
        if (!column.sortValue) return <span key={column.key} className={column.actions ? "text-right" : undefined}>{column.label}</span>
        const active = sort?.key === column.key
        const Icon = !active ? ArrowUpDown : sort.descending ? ArrowDown : ArrowUp
        return <button key={column.key} type="button" onClick={() => toggle(column.key)}
          aria-label={`Sort by ${column.label}${active ? `, sorted ${sort.descending ? "descending" : "ascending"}` : ""}`}
          className="flex items-center gap-1 justify-self-start rounded-md text-xs font-semibold uppercase tracking-wide outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          {column.label}<Icon className="size-3.5" aria-hidden="true"/>
        </button>
      })}
    </div>
    <ul aria-label={label} className="divide-y divide-border">
      {ordered.map(item => <li key={item.id} className="grid min-w-0 grid-cols-2 items-start gap-4 px-5 py-4 transition-colors hover:bg-surface-hover sm:px-6 xl:grid-cols-[var(--directory-columns)] xl:items-center">
        {columns.map(column => <div key={column.key} className={cn(
          "min-w-0 break-words text-sm text-foreground",
          column.primary && "col-span-2 xl:col-span-1",
          column.actions && "col-span-2 flex justify-end xl:col-span-1",
        )}>
          {!column.primary && !column.actions && <span className="mb-1 block text-xs text-muted-foreground xl:sr-only">{column.label}</span>}
          {column.cell(item)}
        </div>)}
      </li>)}
    </ul>
  </div>
}

export function DirectoryState({ active, activeLabel = "Active", inactiveLabel = "Inactive" }: {
  active: boolean
  activeLabel?: string
  inactiveLabel?: string
}) {
  return <Badge variant={active ? "active" : "muted"} className="w-fit">
    {active ? activeLabel : inactiveLabel}
  </Badge>
}
