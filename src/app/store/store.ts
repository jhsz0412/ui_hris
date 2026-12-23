import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { useSelector } from "react-redux"

type Session = { accessToken: string; expiresUtc: string }
type State = { session: Session | null; notice: string }
const key = "hris.session"

function restore(): Session | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? "null")
    if (typeof data?.accessToken === "string" && Date.parse(data.expiresUtc) > Date.now()) return data
  } catch { return null }
  return null
}

const auth = createSlice({
  name: "auth",
  initialState: { session: restore(), notice: "" } as State,
  reducers: {
    signedIn: (_, { payload }: PayloadAction<Session>) => ({ session: payload, notice: "" }),
    signedOut: (_, { payload }: PayloadAction<string>) => ({ session: null, notice: payload }),
  },
})

export const { signedIn, signedOut } = auth.actions
export const store = configureStore({ reducer: auth.reducer, devTools: false })
export const useAuth = () => useSelector((state: State) => state)

store.subscribe(() => {
  const { session } = store.getState()
  if (session) sessionStorage.setItem(key, JSON.stringify(session))
  else sessionStorage.removeItem(key)
})
