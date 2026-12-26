import { signedOut, store } from "@/app/store/store"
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
  const response = options.anonymous
    ? await send(path, options)
    : await authorizedSend(token => send(path, options, token))
  const result = await readResponse<T>(response)
  options.onHeaders?.(response.headers)
  return result
}

export async function apiUpload<T>(
  path: string,
  form: FormData,
  options: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {},
): Promise<T> {
  const response = await authorizedSend(token => {
    options.signal?.throwIfAborted()
    return sendUpload(path, form, token, options.onProgress, options.signal)
  })
  return readResponse<T>(response)
}

export async function apiBlobRequest(path: string, signal?: AbortSignal): Promise<Blob> {
  const response = await authorizedSend(token => {
    signal?.throwIfAborted()
    return send(path, { signal }, token)
  })
  if (!response.ok) await throwResponseError(response)
  return response.blob()
}
