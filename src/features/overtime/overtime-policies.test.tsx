import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import OvertimePoliciesPage from "./OvertimePoliciesPage"
import { overtimeApi } from "./overtime-api"

const state = vi.hoisted(() => ({ manage: true }))
vi.mock("@/features/auth/hooks/use-account", () => ({ usePermission: () => state.manage }))
vi.mock("@/services/company-context", () => ({
  useCompanyIds: () => ["company"], useWriteCompanyId: () => "company", useCompanyGeneration: () => 0,
}))

afterEach(() => {
  state.manage = true
  vi.restoreAllMocks()
})

function start() {
  vi.spyOn(overtimeApi, "policies").mockResolvedValue([])
  vi.spyOn(overtimeApi, "policyOptions").mockResolvedValue({
    employmentTypes: [{ id: "permanent", name: "Permanent" }], employmentStatuses: [], leaveTypes: [],
  })
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <OvertimePoliciesPage />
  </QueryClientProvider>)
}

it("publishes selected rules with CTO disabled and reuses the operation ID on retry", async () => {
  const publish = vi.spyOn(overtimeApi, "publishPolicy").mockRejectedValue(new Error("Try again"))
  start()
  await screen.findByText("No policy revisions.")
  fireEvent.click(screen.getByRole("button", { name: "New revision" }))
  fireEvent.change(await screen.findByLabelText("Policy name"), { target: { value: "Standard overtime" } })
  fireEvent.change(screen.getByLabelText("Effective from"), { target: { value: "2027-02-01" } })
  fireEvent.click(screen.getByLabelText("Permanent"))
  fireEvent.click(screen.getByLabelText("Allow post-shift overtime"))
  expect((screen.getByLabelText("Enable CTO") as HTMLInputElement).checked).toBe(false)
  fireEvent.click(screen.getByRole("button", { name: "Publish revision" }))
  await screen.findByText("Try again")
  expect(publish).toHaveBeenCalledWith("company", expect.objectContaining({
    name: "Standard overtime", effectiveFrom: "2027-02-01", operationId: expect.any(String),
    rules: expect.objectContaining({ employmentTypeIds: ["permanent"], allowAfterShift: true, requiresApproval: true, cto: null }),
  }))
  fireEvent.click(screen.getByRole("button", { name: "Publish revision" }))
  await waitFor(() => expect(publish).toHaveBeenCalledTimes(2))
  expect(publish.mock.calls[0]).toEqual(publish.mock.calls[1])
})

it("hides publication when the company policy manage permission is missing", async () => {
  state.manage = false
  start()
  await screen.findByText("No policy revisions.")
  expect(screen.queryByRole("button", { name: "New revision" })).toBeNull()
})
