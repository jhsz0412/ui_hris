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
  const scoped = { ...options, companyId: options.companyId === undefined ? companyContext.id : options.companyId,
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
  options: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {},
): Promise<T> {
  const generation = companyContext.generation
  const companyId = companyContext.id
  const signal = AbortSignal.any([companyContext.signal, ...(options.signal ? [options.signal] : [])])
  const response = await authorizedSend(token => {
    signal.throwIfAborted()
    return sendUpload(path, form, token, options.onProgress, signal, companyId)
  })
  const result = await readResponse<T>(response)
  assertCompanyGeneration(generation)
  return result
}

export async function apiBlobRequest(path: string, signal?: AbortSignal): Promise<Blob> {
  const generation = companyContext.generation
  const companyId = companyContext.id
  signal = AbortSignal.any([companyContext.signal, ...(signal ? [signal] : [])])
  const response = await authorizedSend(token => {
    signal?.throwIfAborted()
    return send(path, { signal, companyId }, token)
  })
  if (!response.ok) await throwResponseError(response)
  const result = await response.blob()
  assertCompanyGeneration(generation)
  return result
}
