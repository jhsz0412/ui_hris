import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { shallowEqual, useSelector } from "react-redux"
import { companyContext } from "@/services/company-context"

export type Session = { accessToken: string; expiresUtc: string; userId?: string }
export type Challenge = { challengeToken: string; requiresEnrollment: boolean }
type State = { session: Session | null; challenge: Challenge | null; notice: string; generation: number }

// Never restore bearer tokens from older portal versions.
try { sessionStorage.removeItem("hris.session") } catch { /* Storage may be disabled. */ }

const auth = createSlice({
  name: "auth",
  initialState: { session: null, challenge: null, notice: "", generation: 0 } as State,
  reducers: {
    signedIn: (state, { payload }: PayloadAction<Session>) => ({
      session: payload, challenge: null, notice: "", generation: state.generation + 1,
    }),
    renewed: (state, { payload }: PayloadAction<Session>) => { state.session = payload },
    challenged: (state, { payload }: PayloadAction<Challenge>) => ({
      session: null, challenge: payload, notice: "", generation: state.generation + 1,
    }),
    signedOut: (state, { payload }: PayloadAction<string>) => ({
      session: null, challenge: null, notice: payload, generation: state.generation + 1,
    }),
  },
})

export const { signedIn, signedOut, challenged, renewed } = auth.actions
export const store = configureStore({ reducer: auth.reducer, devTools: false })
let sessionGeneration = store.getState().generation
let sessionUserId = store.getState().session?.userId ?? null
store.subscribe(() => {
  if (sessionGeneration !== store.getState().generation) {
    sessionGeneration = store.getState().generation
    const nextSession = store.getState().session
    const nextUserId = nextSession?.userId ?? null
    if (!nextSession || sessionUserId && sessionUserId !== nextUserId) companyContext.select(null, true)
    sessionUserId = nextUserId
  }
})
export const useAuth = () => useSelector(({ session, challenge, notice }: State) => ({ session, challenge, notice }), shallowEqual)
