import { signedOut, store } from "@/app/store/store"
import { refreshSession } from "@/features/auth/api/session"
import { readResponse, send, type RequestOptions } from "@/services/http"

const ended = "Your session ended. Please sign in again."

async function authorizedRequest(path: string, options: RequestOptions) {
  const { generation, session } = store.getState()
  if (!session) throw new Error(ended)
  const currentSession = () => {
    options.signal?.throwIfAborted()
    const state = store.getState()
    if (state.generation !== generation || !state.session) throw new Error(ended)
    return state.session
  }

  const expired = Date.parse(session.expiresUtc) <= Date.now()
  if (expired) await refreshSession()
  let sent = currentSession()
  let response = await send(path, options, sent.accessToken)
  // A late 401 may refer to the token another request already replaced.
  if (response.status === 401 && !expired) {
    if (sent === currentSession()) await refreshSession()
    sent = currentSession()
    response = await send(path, options, sent.accessToken)
  }
  if (response.status === 401 && sent === currentSession()) store.dispatch(signedOut(ended))
  currentSession()
  return response
}

export async function apiRequest<T>(path: string, options: RequestOptions & { onHeaders?: (headers: Headers) => void } = {}): Promise<T> {
  const response = options.anonymous ? await send(path, options) : await authorizedRequest(path, options)
  const result = await readResponse<T>(response)
  options.onHeaders?.(response.headers)
  return result
}
