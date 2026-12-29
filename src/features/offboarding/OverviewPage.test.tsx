import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, expect, it, vi } from "vitest"
import OverviewPage from "./OverviewPage"
import { casesApi, type OffboardingOverview } from "./case-api"

vi.mock("@/services/company-context", () => ({ useCompanyIds: () => ["company"] }))
afterEach(() => vi.restoreAllMocks())

const overview: OffboardingOverview = {
  pendingRequests: 2, upcomingSeparations: 1, activeCases: 3, pendingTasks: 4, overdueTasks: 1,
  completedClearances: 5, executedSeparations: 5, unresolvedFollowUps: 2,
  upcoming: [{ source: "Case", id: "case-id", employeeName: "A. Employee", effectiveDate: "2027-01-15",
    status: "Open", pendingTasks: 2 }],
  byType: [{ label: "Resignation", count: 3 }],
  byDepartment: [{ label: "Operations", count: 3 }],
  byPeriod: [{ label: "2027-01", count: 1 }],
}

it("loads company-scoped overview metrics and links upcoming cases to their workspace", async () => {
  const load = vi.spyOn(casesApi, "overview").mockResolvedValue(overview)
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><OverviewPage /></MemoryRouter></QueryClientProvider>)

  await waitFor(() => expect(load).toHaveBeenCalledWith("company", expect.any(AbortSignal)))
  await screen.findByText("Pending separation requests")
  expect(screen.getByText("Pending separation requests")).toBeTruthy()
  expect(screen.getByText("Unresolved follow-up items")).toBeTruthy()
  expect(screen.getByRole("link", { name: "A. Employee" }).getAttribute("href"))
    .toBe("/offboarding/employees?record=case-id")
  expect(screen.getByText("Resignation")).toBeTruthy()
  expect(screen.getByText("Operations")).toBeTruthy()
})
