import { signedOut, store } from "@/app/store/store"

const base = import.meta.env.VITE_API_BASE_URL || "http://localhost:5068"

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  body?: unknown
  anonymous?: boolean
  signal?: AbortSignal
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, anonymous, signal } = options
  const token = anonymous ? null : store.getState().session?.accessToken
  const response = await fetch(base + path, {
    method,
    signal,
    headers: {
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: JSON.stringify(body),
  }).catch(error => {
    if (signal?.aborted) throw error
    throw new Error("Cannot reach the server. Check your connection and try again.")
  })

  if (!response.ok) {
    if (response.status === 401 && token && token === store.getState().session?.accessToken)
      store.dispatch(signedOut("Your session ended. Please sign in again."))
    const error = await response.json().catch(() => null)
    const validation = Object.values<string[]>(error?.errors ?? {}).flat()[0]
    throw new Error(validation || error?.message || error?.title || "Request failed. Please try again.")
  }
  return response.status === 204 ? undefined as T : response.json()
}
