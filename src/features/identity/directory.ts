import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { z, type ZodType } from "zod"
import type { DirectoryPage } from "@/components/directory/DirectoryList"
import { apiRequest } from "@/services/api-client"

export const identityPageSize = 25

export async function getPagedResult<T>(
  path: string,
  page: number,
  signal: AbortSignal | undefined,
  schema: ZodType<T>,
  resource: string,
  search?: string,
): Promise<DirectoryPage<T>> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(identityPageSize) })
  if (search?.trim()) query.set("search", search.trim())
  const response = await apiRequest<unknown>(`${path}?${query.toString()}`, { signal })
  const parsed = z.object({ items: schema.array(), total: z.number().int().nonnegative() }).safeParse(response)
  if (!parsed.success)
    throw new Error("The server returned invalid " + resource + " data.")
  return parsed.data
}

export async function getArrayResult<T>(
  path: string,
  signal: AbortSignal | undefined,
  schema: ZodType<T>,
  resource: string,
): Promise<T[]> {
  const response = await apiRequest<unknown>(path, { signal })
  const parsed = schema.array().safeParse(response)
  if (!parsed.success)
    throw new Error("The server returned invalid " + resource + " data.")
  return parsed.data
}

export function useIdentityDirectory<T>(
  key: readonly string[],
  getPage: (page: number, signal: AbortSignal) => Promise<DirectoryPage<T>>,
) {
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: [...key, page, identityPageSize],
    queryFn: ({ signal }) => getPage(page, signal),
    retry: false,
  })
  return { query, pagination: { page, pageSize: identityPageSize, onChange: setPage } }
}
