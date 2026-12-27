import type { CSSProperties, ReactNode } from "react"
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

  return <div style={gridStyle}>
    <div aria-hidden="true" className="hidden gap-4 bg-muted/40 px-6 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground xl:grid xl:grid-cols-[var(--directory-columns)]">
      {columns.map(column => <span key={column.key} className={column.actions ? "text-right" : undefined}>{column.label}</span>)}
    </div>
    <ul aria-label={label} className="divide-y divide-border">
      {rows.map(item => <li key={item.id} className="grid min-w-0 grid-cols-2 items-start gap-4 px-5 py-4 transition-colors hover:bg-surface-hover sm:px-6 xl:grid-cols-[var(--directory-columns)] xl:items-center">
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
  return <Badge variant="muted" className={active ? "w-fit bg-success-subtle text-success-subtle-foreground" : "w-fit"}>
    {active ? activeLabel : inactiveLabel}
  </Badge>
}
