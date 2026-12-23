import { useState } from "react"
import type { UseQueryResult } from "@tanstack/react-query"
import { Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Props<T> = {
  title: string
  query: UseQueryResult<T[]>
  label: (item: T) => string
  detail?: (item: T) => string
}

export default function DirectoryList<T extends { id: string }>({ title, query, label, detail }: Props<T>) {
  const [search, setSearch] = useState("")
  const term = search.trim().toLowerCase()
  const rows = query.data?.filter(item =>
    [label(item), detail?.(item)].some(value => value?.toLowerCase().includes(term))
  ) ?? []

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
            placeholder={"Search " + title.toLowerCase()} value={search} onChange={event => setSearch(event.target.value)}/>
        </div>
        <ul className="mt-3 divide-y divide-slate-200">
          {rows.map(item => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-4">
            <span className="break-words font-medium">{label(item)}</span>
            {detail && <span className="text-slate-600">{detail(item)}</span>}
          </li>)}
        </ul>
        {!rows.length && <p role="status">{term ? "No matching results." : "No records yet."}</p>}
      </>}
  </>
}
