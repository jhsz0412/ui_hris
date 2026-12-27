import { vi } from "vitest"

export const testCompany = {
  id: "11111111-1111-1111-1111-111111111111",
  code: "DEFAULT",
  legalName: "Default Company, Inc.",
  displayName: "Default Company",
  address: null,
  country: "PH",
  currency: "PHP",
  timeZone: "Asia/Manila",
  isActive: true,
  rowVersion: "AAAAAAAAAAAAAAAAAAAAAA==",
}

/** Handles the header company lookup without recording it in a test's API mock. */
export function withCompanyFetch(handler: (input: string, init?: RequestInit) => Promise<Response>) {
  return vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(input), "http://localhost").pathname
    if (path === "/api/companies/available") return Promise.resolve(Response.json([testCompany]))
    return handler(String(input), init)
  })
}
