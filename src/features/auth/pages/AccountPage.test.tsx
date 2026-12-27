import { afterEach, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { accounts, type SessionInfo } from "@/features/auth/api/accounts"
import { endSession } from "@/features/auth/api/session"
import AccountPage from "@/features/auth/pages/AccountPage"

vi.mock("@/features/auth/api/session", async importOriginal => ({
  ...await importOriginal<typeof import("@/features/auth/api/session")>(),
  endSession: vi.fn(),
}))

const device: SessionInfo = {
  id: "session-laptop",
  deviceLabel: "Work laptop",
  authenticationMethod: "Password",
  authenticatedAtUtc: "2026-12-20T08:00:00Z",
  lastActivityAtUtc: "2026-12-27T09:00:00Z",
  absoluteExpiresAtUtc: "2027-01-01T08:00:00Z",
  mfaSatisfiedAtUtc: "2026-12-20T08:00:00Z",
  revokedAtUtc: null,
}

function start() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  client.setQueryData(["identity", "me"], { username: "staff", roles: [], permissions: [], mustChangePassword: false })
  render(<QueryClientProvider client={client}><AccountPage/></QueryClientProvider>)
}

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks() })

it("shows session activity and revokes only the selected active device", async () => {
  const revoked = { ...device, id: "session-phone", deviceLabel: "Old phone", revokedAtUtc: "2026-12-26T08:00:00Z" }
  const sessions = vi.spyOn(accounts, "getSessions").mockResolvedValue({ items: [device, revoked], total: 2 })
  const revoke = vi.spyOn(accounts, "revokeSession").mockResolvedValue(undefined)
  start()

  const list = await screen.findByRole("list", { name: "Recorded sessions" })
  const laptop = within(within(list).getByText("Work laptop").closest("li")!)
  const phone = within(within(list).getByText("Old phone").closest("li")!)
  expect(laptop.getByText("MFA")).toBeTruthy()
  expect(laptop.getByText("Active")).toBeTruthy()
  expect(phone.getByText("Revoked")).toBeTruthy()
  expect(phone.queryByRole("button", { name: "Revoke" })).toBeNull()

  sessions.mockResolvedValue({ items: [{ ...device, revokedAtUtc: "2026-12-27T10:00:00Z" }, revoked], total: 2 })
  fireEvent.click(laptop.getByRole("button", { name: "Revoke" }))
  await waitFor(() => expect(revoke.mock.calls[0]?.[0]).toBe(device.id))
  await waitFor(() => expect(within(list).queryByRole("button", { name: "Revoke" })).toBeNull())
})

it("keeps sign out all devices available and ends the local session after success", async () => {
  vi.spyOn(accounts, "getSessions").mockResolvedValue({ items: [], total: 0 })
  const logout = vi.spyOn(accounts, "logoutAll").mockResolvedValue(undefined)
  start()
  expect(await screen.findByText("No sessions recorded.")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Sign out all devices" }))
  await waitFor(() => expect(logout).toHaveBeenCalledOnce())
  await waitFor(() => expect(endSession).toHaveBeenCalledWith("Signed out from all devices."))
})
