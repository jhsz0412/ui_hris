import { challenged, renewed, signedIn, signedOut, store, type Challenge, type Session } from "@/app/store/store"
import { readResponse, send } from "@/services/http"
import type { Profile } from "@/features/auth/api/accounts"

type LoginResult = { accessToken: string; expiresUtc: string; user: Profile }
type AuthResult = LoginResult | Challenge
const ended = "Your session ended. Please sign in again."
const logoutKey = "hris.signedOut"

// Only a sign-out flag is shared. A failed revocation must not restore the cookie on reload.
function blockRestore(block: boolean) {
  try {
    if (block) localStorage.setItem(logoutKey, "1")
    else localStorage.removeItem(logoutKey)
  } catch { /* Storage may be disabled. */ }
}

function restoreBlocked() {
  try { return localStorage.getItem(logoutKey) === "1" } catch { return false }
}

window.addEventListener("storage", event => {
  if (event.key === logoutKey && event.newValue === "1") store.dispatch(signedOut("Signed out."))
})

// Serialize rotating cookie operations across tabs, with an in-tab queue for older browsers.
let queue = Promise.resolve()
function withCookieLock(work: () => Promise<void>) {
  if (navigator.locks) return navigator.locks.request("hris.session", work)
  const result = queue.then(work)
  queue = result.catch(() => undefined)
  return result
}

function accept(result: AuthResult, previous: Session | null) {
  if ("challengeToken" in result && result.challengeToken && typeof result.requiresEnrollment === "boolean") {
    store.dispatch(challenged({ challengeToken: result.challengeToken, requiresEnrollment: result.requiresEnrollment }))
    return
  }
  if (!("accessToken" in result) || !result.accessToken || !(Date.parse(result.expiresUtc) > Date.now()))
    throw new Error("The server returned an invalid session. Sign in again.")
  // A different tab can sign into a different account while this tab is open.
  if (previous?.userId && previous.userId !== result.user?.id) throw new Error(ended)
  const session = { accessToken: result.accessToken, expiresUtc: result.expiresUtc, userId: result.user?.id }
  blockRestore(false)
  store.dispatch(previous ? renewed(session) : signedIn(session))
}

export function authenticate(path: "/api/users/login" | "/api/mfa/verify" | "/api/sso/complete", body?: unknown) {
  const { generation } = store.getState()
  return withCookieLock(async () => {
    if (generation !== store.getState().generation) return
    const result = await readResponse<AuthResult>(await send(path, { method: "POST", body: body ?? {} }))
    if (generation === store.getState().generation) accept(result, null)
  })
}

let pending: { generation: number; promise: Promise<void> } | undefined

export function refreshSession(notice = ended) {
  const { generation, session, challenge } = store.getState()
  if (challenge || (!session && restoreBlocked())) return Promise.resolve()
  if (pending?.generation === generation) return pending.promise
  const promise = withCookieLock(async () => {
    if (generation !== store.getState().generation) return
    if (restoreBlocked()) {
      store.dispatch(signedOut("Signed out."))
      return
    }
    const response = await send("/api/users/refresh", { method: "POST", body: {}, signal: AbortSignal.timeout(15000) })
    const result = await readResponse<AuthResult>(response)
    if (generation === store.getState().generation && !restoreBlocked()) accept(result, session)
  }).catch(() => {
    if (generation === store.getState().generation) store.dispatch(signedOut(session ? notice : ""))
  }).finally(() => {
    if (pending?.generation === generation) pending = undefined
  })
  pending = { generation, promise }
  return promise
}

export function endSession(message: string) {
  blockRestore(true)
  store.dispatch(signedOut(message))
}

export async function logout() {
  const token = store.getState().session?.accessToken
  endSession("Signing out…")
  const { generation } = store.getState()
  let message = "Signed out."
  try {
    await withCookieLock(async () => {
      await readResponse<void>(await send("/api/users/logout", { method: "POST", signal: AbortSignal.timeout(15000) }, token))
    })
  } catch {
    message = "Signed out locally. Server revocation could not be confirmed."
  }
  if (generation === store.getState().generation) store.dispatch(signedOut(message))
}
