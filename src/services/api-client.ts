import { signedOut, store } from "@/app/store/store"
import { assertCompanyGeneration, companyContext } from "@/services/company-context"
import { refreshSession } from "@/features/auth/api/session"
import { readResponse, send, sendUpload, throwResponseError, type RequestOptions } from "@/services/http"

const ended = "Your session ended. Please sign in again."

async function authorizedSend(request: (token: string) => Promise<Response>) {
  const { generation, session } = store.getState()
  if (!session) throw new Error(ended)
  const currentSession = () => {
    const state = store.getState()
    if (state.generation !== generation || !state.session) throw new Error(ended)
    return state.session
  }

  const expired = Date.parse(session.expiresUtc) <= Date.now()
  if (expired) await refreshSession()
  let sent = currentSession()
  let response = await request(sent.accessToken)
  // A late 401 may refer to the token another request already replaced.
  if (response.status === 401 && !expired) {
    if (sent === currentSession()) await refreshSession()
    sent = currentSession()
    response = await request(sent.accessToken)
  }
  if (response.status === 401 && sent === currentSession()) store.dispatch(signedOut(ended))
  currentSession()
  return response
}

export async function apiRequest<T>(path: string, options: RequestOptions & { onHeaders?: (headers: Headers) => void } = {}): Promise<T> {
  const generation = companyContext.generation
  const isRead = (options.method ?? "GET") === "GET"
  const companyId = options.companyId === undefined
    ? isRead ? companyContext.id : companyContext.ids.length > 1 ? companyContext.writeId : companyContext.id
    : options.companyId
  if (!isRead && companyContext.ids.length > 1 && !companyId)
    throw new Error("Choose a company for this change in the company selector.")
  const scoped = { ...options, companyId,
    companyIds: isRead ? options.companyIds ?? companyContext.ids : undefined,
    signal: AbortSignal.any([companyContext.signal, ...(options.signal ? [options.signal] : [])]) }
  const response = options.anonymous
    ? await send(path, options)
    : await authorizedSend(token => send(path, scoped, token))
  const result = await readResponse<T>(response)
  if (!options.anonymous) assertCompanyGeneration(generation)
  options.onHeaders?.(response.headers)
  return result
}

export async function apiUpload<T>(
  path: string,
  form: FormData,
  options: { onProgress?: (percent: number) => void; signal?: AbortSignal; companyId?: string; method?: "POST" | "PUT";
    anonymous?: boolean; credentials?: RequestCredentials } = {},
): Promise<T> {
  const generation = companyContext.generation
  const companyId = options.anonymous ? undefined
    : options.companyId ?? (companyContext.ids.length > 1 ? companyContext.writeId : companyContext.id)
  if (!options.anonymous && companyContext.ids.length > 1 && !companyId)
    throw new Error("Choose a company for this change in the company selector.")
  const signal = AbortSignal.any([companyContext.signal, ...(options.signal ? [options.signal] : [])])
  const response = options.anonymous
    ? await send(path, { method: options.method ?? "POST", body: form, anonymous: true,
      credentials: options.credentials ?? "omit", signal })
    : await authorizedSend(token => {
      signal.throwIfAborted()
      return sendUpload(path, form, token, options.onProgress, signal, companyId, undefined, options.method ?? "POST")
    })
  const result = await readResponse<T>(response)
  if (!options.anonymous) assertCompanyGeneration(generation)
  return result
}

export async function apiBlobRequest(path: string, signal?: AbortSignal, requestedCompanyId?: string): Promise<Blob> {
  const generation = companyContext.generation
  const companyId = requestedCompanyId ?? companyContext.id
  const companyIds = requestedCompanyId ? [requestedCompanyId] : companyContext.ids
  signal = AbortSignal.any([companyContext.signal, ...(signal ? [signal] : [])])
  const response = await authorizedSend(token => {
    signal?.throwIfAborted()
    return send(path, { signal, companyId, companyIds }, token)
  })
  if (!response.ok) await throwResponseError(response)
  const result = await response.blob()
  assertCompanyGeneration(generation)
  return result
}
