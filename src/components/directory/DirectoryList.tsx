import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export type DirectoryPage<T> = { items: T[]; total: number }

type Props<T> = {
  title: string
  query: UseQueryResult<T[] | DirectoryPage<T>>
  pagination?: { page: number; pageSize: number; onChange: (page: number) => void }
  label: (item: T) => string
  detail?: (item: T) => string
}

export default function DirectoryList<T extends { id: string }>({ title, query, label, detail, pagination }: Props<T>) {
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

  return <>
    <h1>{title}</h1>
    {query.isPending ? <p className="mt-5" role="status">Loading {title.toLowerCase()}…</p> :
      query.isError ? <div className="mt-5 space-y-3">
        <p role="alert">{query.error.message}</p>
        <Button onClick={() => query.refetch()} disabled={query.isFetching}>Retry</Button>
      </div> :
      <>
        <div className="relative mt-5">
          <Search size={17} className="absolute left-3 top-3 text-slate-500" aria-hidden/>
          <Input className="h-10 pl-10" type="search" aria-label={"Search " + title.toLowerCase()}
            placeholder={pagination ? "Search this page" : "Search " + title.toLowerCase()} value={search} onChange={event => setSearch(event.target.value)}/>
        </div>
        <ul className="mt-3 divide-y divide-slate-200">
          {rows.map(item => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-4">
            <span className="break-words font-medium">{label(item)}</span>
            {detail && <span className="text-slate-600">{detail(item)}</span>}
          </li>)}
        </ul>
        {!rows.length && <p role="status">{term ? "No matching results." : "No records yet."}</p>}
        {pagination && <nav aria-label={title + " pages"} className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <Button variant="outline" disabled={pagination.page <= 1} onClick={() => changePage(pagination.page - 1)}>Previous</Button>
          <span>Page {pagination.page} · {total} total</span>
          <Button variant="outline" disabled={pagination.page * pagination.pageSize >= total}
            onClick={() => changePage(pagination.page + 1)}>Next</Button>
        </nav>}
      </>}
  </>
}
