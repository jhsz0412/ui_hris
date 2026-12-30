import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, expect, it, vi } from "vitest"
import PlansPage from "./PlansPage"
import ProvidersPage from "./ProvidersPage"
import {
  benefitsApi,
  type BenefitCategory,
  type BenefitPlan,
  type BenefitPlanOptions,
  type BenefitProvider,
  type BenefitType,
} from "./benefits-api"

vi.mock("@/features/auth/hooks/use-account", () => ({
  usePermission: () => true,
}))
vi.mock("@/services/company-context", () => ({
  useCompanyIds: () => ["company"],
  useWriteCompanyId: () => "company",
  useCompanyGeneration: () => 0,
}))
afterEach(() => vi.restoreAllMocks())

const version = "AAAAAAAAAAAAAAAAAAAAAA=="
const category: BenefitCategory = {
  id: "category", code: "HEALTH-MEDICAL", name: "Health & Medical", description: null, sortOrder: 10,
  isActive: true, rowVersion: version,
}
const type: BenefitType = {
  id: "type", code: "HMO", name: "HMO", administrationMethod: 2, description: null, isActive: true, rowVersion: version,
}
const provider: BenefitProvider = {
  id: "provider", code: "SAMPLE-HMO", name: "Sample HMO Provider", kind: 1, contactPerson: "Contact",
  email: "contact@example.com", phone: "1234567", address: "Manila", notes: null, isActive: true, rowVersion: version,
}
const plan: BenefitPlan = {
  id: "plan", code: "HMO-STARTER", status: 2, publishedRevision: 1, rowVersion: version,
  definition: {
    name: "Starter HMO", description: "Starter", categoryId: "category", benefitTypeId: "type",
    providerId: "provider", effectiveFrom: "2026-01-01", effectiveTo: null, coverageAmount: 100000,
    coveragePercentage: null, employeeContribution: { type: 0, value: 0 },
    employerContribution: { type: 2, value: 5 }, allowsDependents: true, maxDependents: 2,
    requiresApproval: true, policyReference: "POL-1", notes: null,
  },
}
const options: BenefitPlanOptions = { categories: [category], types: [type], providers: [provider] }

const renderPage = (page: React.ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{page}</MemoryRouter>
  </QueryClientProvider>)

it("loads plans, categories and types and publishes a draft plan", async () => {
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([plan])
  vi.spyOn(benefitsApi, "planOptions").mockResolvedValue(options)
  const revisions = vi.spyOn(benefitsApi, "revisions").mockResolvedValue([{
    number: 1, definition: { ...plan.definition, name: "Published HMO" }, categoryName: "Health & Medical",
    benefitTypeName: "HMO", administrationMethod: 2, providerName: "Sample HMO Provider",
    publishedAtUtc: "2026-01-01T00:00:00Z",
  }])
  const status = vi.spyOn(benefitsApi, "changePlanStatus").mockResolvedValue({ ...plan, status: 1 })

  renderPage(<PlansPage />)

  await screen.findByText("Starter HMO")
  expect(screen.getByText("HMO-STARTER", { exact: false })).toBeTruthy()
  expect(screen.getAllByText("Health & Medical").length).toBeGreaterThan(0)
  expect(screen.getByText("Provider administered")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "History" }))
  expect(await screen.findByText("Published HMO")).toBeTruthy()
  expect(revisions).toHaveBeenCalledWith("company", "plan", expect.any(AbortSignal))
  fireEvent.click(screen.getByRole("button", { name: "Close" }))

  fireEvent.click(screen.getByRole("button", { name: "Deactivate" }))
  await waitFor(() => expect(status).toHaveBeenCalledWith("company", plan, "deactivate"))
})

it("creates and edits providers with validated input", async () => {
  vi.spyOn(benefitsApi, "providers").mockResolvedValue([provider])
  const saveProvider = vi.spyOn(benefitsApi, "saveProvider").mockResolvedValue(provider)

  renderPage(<ProvidersPage />)

  await screen.findByText("Sample HMO Provider")
  expect(screen.getByText("HMO")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Edit" }))
  const name = await screen.findByLabelText("Provider name")
  fireEvent.change(name, { target: { value: "Updated Provider" } })
  fireEvent.click(screen.getByRole("button", { name: "Save provider" }))
  await waitFor(() => expect(saveProvider).toHaveBeenCalledWith("company", expect.objectContaining({
    name: "Updated Provider", code: "SAMPLE-HMO", kind: 1, email: "contact@example.com",
  }), provider))
})

it("creates benefit categories and types from the plans workspace", async () => {
  vi.spyOn(benefitsApi, "plans").mockResolvedValue([plan])
  vi.spyOn(benefitsApi, "planOptions").mockResolvedValue(options)
  const saveCategory = vi.spyOn(benefitsApi, "saveCategory").mockResolvedValue(category)
  const saveType = vi.spyOn(benefitsApi, "saveType").mockResolvedValue(type)

  renderPage(<PlansPage />)

  await screen.findByText("Starter HMO")
  fireEvent.click(screen.getByRole("button", { name: "New category" }))
  fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Custom Category" } })
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "custom-cat" } })
  fireEvent.click(screen.getByRole("button", { name: "Save category" }))
  await waitFor(() => expect(saveCategory).toHaveBeenCalledWith("company", expect.objectContaining({
    code: "custom-cat", name: "Custom Category", isActive: true,
  }), undefined))

  await screen.findByText("Starter HMO")
  fireEvent.click(screen.getByRole("button", { name: "New type" }))
  fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Allowance" } })
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "ALLOWANCE" } })
  fireEvent.click(screen.getByRole("button", { name: "Save benefit type" }))
  await waitFor(() => expect(saveType).toHaveBeenCalledWith("company", expect.objectContaining({
    code: "ALLOWANCE", name: "Allowance", administrationMethod: 1, isActive: true,
  }), undefined))
})
