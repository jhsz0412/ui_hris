import { afterEach, expect, it, vi } from "vitest"
import { signedIn, signedOut, store } from "@/app/store/store"
import { logout, refreshSession } from "@/features/auth/api/session"
import { apiRequest } from "@/services/api-client"
import { companyContext } from "@/services/company-context"

const session = (accessToken: string) => ({
  accessToken, expiresUtc: new Date(Date.now() + 60000).toISOString(), userId: "staff",
})
const refreshed = () => Response.json({ ...session("new"), user: { id: "staff" } })
const rejected = () => new Response(null, { status: 401 })

afterEach(() => {
  vi.unstubAllGlobals()
  store.dispatch(signedOut(""))
  localStorage.removeItem("hris.signedOut")
})

it("serializes concurrent refreshes under a Web Lock and retries each request with the new token", async () => {
  store.dispatch(signedIn(session("old")))
  const request = vi.fn((_name: string, work: () => Promise<void>) => work())
  vi.stubGlobal("navigator", { locks: { request } })
  const api = vi.fn()
    .mockResolvedValueOnce(rejected()).mockResolvedValueOnce(rejected())
    .mockResolvedValueOnce(refreshed())
    .mockResolvedValueOnce(Response.json("a")).mockResolvedValueOnce(Response.json("b"))
  vi.stubGlobal("fetch", api)
  expect(await Promise.all([apiRequest("/a"), apiRequest("/b")])).toEqual(["a", "b"])
  expect(request).toHaveBeenCalledTimes(1)
  expect(request.mock.calls[0][0]).toBe("hris.session")
  expect(api).toHaveBeenCalledTimes(5)
  expect(api.mock.calls[2][0]).toMatch(/users\/refresh$/)
  expect(api.mock.calls[2][1].headers.Authorization).toBeUndefined()
  for (const [, options] of api.mock.calls.slice(3))
    expect(options.headers.Authorization).toBe("Bearer new")
})

it("does not retry a second 401 or refresh an anonymous 401", async () => {
  store.dispatch(signedIn(session("old")))
  const api = vi.fn().mockResolvedValueOnce(rejected()).mockResolvedValueOnce(refreshed())
    .mockResolvedValueOnce(rejected()).mockResolvedValueOnce(rejected())
  vi.stubGlobal("fetch", api)
  await expect(apiRequest("/private")).rejects.toThrow(/session ended/)
  expect(store.getState().session).toBeNull()
  await expect(apiRequest("/public", { anonymous: true })).rejects.toThrow()
  expect(api).toHaveBeenCalledTimes(4)
})

it("renews an expired token before sending a protected request", async () => {
  store.dispatch(signedIn({ ...session("old"), expiresUtc: new Date(0).toISOString() }))
  const api = vi.fn().mockResolvedValueOnce(refreshed()).mockResolvedValueOnce(Response.json("ok"))
  vi.stubGlobal("fetch", api)
  expect(await apiRequest("/private")).toBe("ok")
  expect(api.mock.calls[0][0]).toMatch(/users\/refresh$/)
  expect(api.mock.calls[1][1].headers.Authorization).toBe("Bearer new")
})

it("sends combined read scope and requires a specific write company", async () => {
  store.dispatch(signedIn(session("multi")))
  const companyA = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
  const companyB = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
  companyContext.selectMany([companyA, companyB])
  const api = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(Response.json({ ok: true })))
  vi.stubGlobal("fetch", api)

  await apiRequest("/api/organization/departments")
  const readHeaders = new Headers(api.mock.calls[0]?.[1]?.headers)
  expect(readHeaders.get("X-Company-Ids")).toBe(`${companyA},${companyB}`)

  await expect(apiRequest("/api/organization/departments", { method: "POST", body: {} }))
    .rejects.toThrow(/choose a company/i)
  expect(api).toHaveBeenCalledOnce()

  companyContext.selectWriteCompany(companyB)
  await apiRequest("/api/organization/departments", { method: "POST", body: {} })
  const writeHeaders = new Headers(api.mock.calls[1]?.[1]?.headers)
  expect(writeHeaders.get("X-Company-Id")).toBe(companyB)
  expect(writeHeaders.get("X-Company-Ids")).toBeNull()
})

it("does not replay an operation as a different user", async () => {
  store.dispatch(signedIn(session("old")))
  const api = vi.fn().mockResolvedValueOnce(rejected())
    .mockResolvedValueOnce(Response.json({ ...session("new"), user: { id: "another" } }))
  vi.stubGlobal("fetch", api)
  await expect(apiRequest("/private", { method: "POST", body: {} })).rejects.toThrow(/session ended/)
  expect(store.getState().session).toBeNull()
  expect(api).toHaveBeenCalledTimes(2)
})

it("ignores a late refresh after logout and blocks automatic restoration if revocation fails", async () => {
  store.dispatch(signedIn(session("old")))
  let complete!: (response: Response) => void
  const api = vi.fn().mockReturnValueOnce(new Promise<Response>(resolve => { complete = resolve }))
    .mockRejectedValueOnce(new Error("offline"))
  vi.stubGlobal("fetch", api)
  const refresh = refreshSession()
  await vi.waitFor(() => expect(api).toHaveBeenCalledOnce())
  const ending = logout()
  expect(store.getState().session).toBeNull()
  complete(refreshed())
  await Promise.all([refresh, ending])
  await refreshSession()
  expect(store.getState().session).toBeNull()
  expect(store.getState().notice).toMatch(/revocation could not be confirmed/)
  expect(api).toHaveBeenCalledTimes(2)
  expect(api.mock.calls[1][0]).toMatch(/users\/logout$/)
})

it("clears the in-memory session when another tab signs out", () => {
  store.dispatch(signedIn(session("old")))
  window.dispatchEvent(new StorageEvent("storage", { key: "hris.signedOut", newValue: "1" }))
  expect(store.getState().session).toBeNull()
})
