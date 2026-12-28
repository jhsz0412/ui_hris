import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { signedIn, signedOut, store } from "@/app/store/store"
import { companyContext } from "@/services/company-context"
import { testCompany, withCompanyFetch } from "@/test/company-fetch"
import ReferenceDataPage from "./ReferenceDataPage"

afterEach(() => {
  vi.unstubAllGlobals()
  companyContext.select(null)
  store.dispatch(signedOut(""))
})

it("lists and saves company-scoped Employee Relations reference data", async () => {
  store.dispatch(signedIn({ accessToken: "token", expiresUtc: new Date(Date.now() + 60000).toISOString() }))
  companyContext.select(testCompany.id)
  const calls: string[] = []
  vi.stubGlobal("fetch", withCompanyFetch(async (input, init) => {
    const url = new URL(input)
    if (url.pathname === "/api/users/me") {
      return Response.json({ username: "admin", roles: [], permissions: [
        "employee-relations.references.read",
        "employee-relations.references.manage",
      ] })
    }
    if (url.pathname === "/api/employee-relations/incident-types") {
      calls.push(`${init?.method ?? "GET"} ${url.pathname}`)
      if ((init?.method ?? "GET") === "POST") {
        const body = JSON.parse(String(init?.body))
        return Response.json({
          id: "incident-new",
          code: body.code,
          name: body.name,
          description: body.description,
          isActive: body.isActive,
          rowVersion: "AQID",
        }, { status: 201 })
      }
      return Response.json([{
        id: "incident-1",
        code: "MISCONDUCT",
        name: "Misconduct",
        description: "Reported misconduct",
        isActive: true,
        rowVersion: "AQID",
      }])
    }
    return new Response(null, { status: 404 })
  }))

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ReferenceDataPage />
    </QueryClientProvider>,
  )

  expect(await screen.findByText("Misconduct")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: /New value/i }))
  fireEvent.change(screen.getByLabelText(/Code/i), { target: { value: "SAFETY" } })
  fireEvent.change(screen.getByLabelText(/Name/i), { target: { value: "Safety Incident" } })
  fireEvent.click(screen.getByRole("button", { name: "Save" }))

  await waitFor(() =>
    expect(calls).toContain("POST /api/employee-relations/incident-types"),
  )
})
