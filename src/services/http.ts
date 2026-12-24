const base = import.meta.env.VITE_API_BASE_URL || "http://localhost:5068"

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  body?: unknown
  anonymous?: boolean
  signal?: AbortSignal
}

export async function send(path: string, options: RequestOptions, token?: string) {
  const { method = "GET", body, signal } = options
  return fetch(base + path, {
    method,
    signal,
    credentials: "include",
    headers: {
      "X-HRIS-CSRF": "1",
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: JSON.stringify(body),
  }).catch(error => {
    if (signal?.aborted) throw error
    throw new Error("Cannot reach the server. Check your connection and try again.")
  })
}

export async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    const validation = Object.values<string[]>(error?.errors ?? {}).flat()[0]
    throw new Error(validation || error?.message || error?.title || "Request failed. Please try again.")
  }
  return response.status === 204 ? undefined as T : response.json()
}
