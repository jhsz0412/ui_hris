const base = import.meta.env.VITE_API_BASE_URL || "http://localhost:5068"

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  body?: unknown
  anonymous?: boolean
  signal?: AbortSignal
  companyId?: string | null
  companyIds?: string[]
  credentials?: RequestCredentials
}

export async function send(path: string, options: RequestOptions, token?: string) {
  const { method = "GET", body, signal } = options
  const multipart = body instanceof FormData
  return fetch(base + path, {
    method,
    signal,
    credentials: options.credentials ?? "include",
    headers: {
      "X-HRIS-CSRF": "1",
      ...(options.companyId && { "X-Company-Id": options.companyId }),
      ...(options.companyIds?.length && { "X-Company-Ids": options.companyIds.join(",") }),
      ...(body !== undefined && !multipart && { "Content-Type": "application/json" }),
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: multipart ? body : JSON.stringify(body),
  }).catch(error => {
    if (signal?.aborted) throw error
    throw new Error("Cannot reach the server. Check your connection and try again.")
  })
}

export function sendUpload(
  path: string,
  form: FormData,
  token: string,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal,
  companyId?: string | null,
  companyIds?: string[],
  method: "POST" | "PUT" = "POST",
): Promise<Response> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("The operation was aborted.", "AbortError"))
      return
    }
    const xhr = new XMLHttpRequest()
    xhr.open(method, base + path)
    xhr.withCredentials = true
    xhr.setRequestHeader("X-HRIS-CSRF", "1")
    if (companyId) xhr.setRequestHeader("X-Company-Id", companyId)
    if (companyIds?.length) xhr.setRequestHeader("X-Company-Ids", companyIds.join(","))
    xhr.setRequestHeader("Authorization", "Bearer " + token)
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total > 0 && onProgress) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)))
      }
    }
    const onAbort = () => xhr.abort()
    signal?.addEventListener("abort", onAbort, { once: true })
    const cleanup = () => signal?.removeEventListener("abort", onAbort)
    xhr.onload = () => {
      cleanup()
      const headers = new Headers()
      const contentType = xhr.getResponseHeader("Content-Type")
      if (contentType) headers.set("Content-Type", contentType)
      const body = [204, 205, 304].includes(xhr.status) ? null : xhr.responseText
      resolve(new Response(body, {
        status: xhr.status,
        statusText: xhr.statusText,
        headers,
      }))
    }
    xhr.onerror = () => {
      cleanup()
      reject(new Error("Cannot reach the server. Check your connection and try again."))
    }
    xhr.onabort = () => {
      cleanup()
      reject(new DOMException("The operation was aborted.", "AbortError"))
    }
    xhr.send(form)
  })
}

export class HttpError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function throwResponseError(response: Response): Promise<never> {
  const error = await response.json().catch(() => null)
  const validation = Object.values<string[]>(error?.errors ?? {}).flat()[0]
  throw new HttpError(validation || error?.message || error?.title || "Request failed. Please try again.", response.status)
}

export async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) await throwResponseError(response)
  return response.status === 204 ? undefined as T : response.json()
}
