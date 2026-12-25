import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/ui/page-header"
import { Pagination } from "@/components/ui/pagination"
import { SearchInput } from "@/components/ui/search-input"

export type DirectoryPage<T> = { items: T[]; total: number }

type Props<T> = {
  title: string
  query: UseQueryResult<T[] | DirectoryPage<T>>
  pagination?: { page: number; pageSize: number; onChange: (page: number) => void }
  label: (item: T) => string
  detail?: (item: T) => string
  badge?: (item: T) => { variant: string; label: string } | null
  actions?: (item: T) => React.ReactNode
}

export default function DirectoryList<T extends { id: string }>({ title, query, label, detail, badge, actions, pagination }: Props<T>) {
  const [search, setSearch] = useState("")
  const term = search.trim().toLowerCase()
  const items = Array.isArray(query.data) ? query.data : query.data?.items
  const total = Array.isArray(query.data) ? query.data.length : query.data?.total ?? 0
  const rows = items?.filter(item =>
    [label(item), detail?.(item)].some(value => value?.toLowerCase().includes(term))
  ) ?? []

  function changePage(page: number) {
    setSearch("")
    pagination?.onChange(page)
  }

  return <div className="space-y-6">
    <PageHeader title={title} />

    {query.isPending ? <p role="status">Loading {title.toLowerCase()}…</p> :
      query.isError ? <div className="space-y-3">
        <Alert variant="destructive">{query.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>Retry</Button>
      </div> :
      <>
        <SearchInput
          label={"Search " + title.toLowerCase()}
          placeholder={pagination ? "Search this page" : "Search " + title.toLowerCase()}
          value={search}
          onChange={setSearch}
        />
        <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
          {rows.map(item => {
            const itemBadge = badge?.(item)
            return <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0">
                <p className="break-words font-medium text-foreground">{label(item)}</p>
                {detail && <p className="break-words text-sm text-muted-foreground">{detail(item)}</p>}
              </div>
              <div className="flex items-center gap-3">
                {itemBadge && (
                  <Badge
                    variant={itemBadge.variant as "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info" | "muted"}
                  >
                    {itemBadge.label}
                  </Badge>
                )}
                {actions && <>{actions(item)}</>}
              </div>
            </li>
          })}
        </ul>
        {!rows.length && <EmptyState
          title={term ? "No matching results." : "No records yet."}
          description={term ? "Try adjusting your search terms." : `No ${title.toLowerCase()} yet.`}
        />}
        {pagination && <Pagination page={pagination.page} pageSize={pagination.pageSize} total={total} onChange={changePage} />}
      </>}
  </div>
}
