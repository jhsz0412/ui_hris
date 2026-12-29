import { StrictMode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import CompanyLogo from "./CompanyLogo"

afterEach(() => { vi.unstubAllGlobals() })

it("uses a live object URL when mounting a cached logo in Strict Mode and falls back on image errors", () => {
  const path = "/api/companies/11111111-1111-1111-1111-111111111111/logo"
  const client = new QueryClient()
  client.setQueryData(["company-logo", path], new Blob(["company logo"], { type: "image/png" }))
  let nextUrl = 0
  const activeUrls = new Set<string>()
  const createObjectURL = () => {
    const url = `blob:company-logo-${++nextUrl}`
    activeUrls.add(url)
    return url
  }
  vi.stubGlobal("URL", Object.assign(class extends URL {}, {
    createObjectURL,
    revokeObjectURL: (url: string) => activeUrls.delete(url),
  }))

  render(<StrictMode><QueryClientProvider client={client}>
    <CompanyLogo logoUrl={path} name="Example" />
  </QueryClientProvider></StrictMode>)

  const image = screen.getByRole<HTMLImageElement>("img", { name: "Example logo" })
  expect(activeUrls).toEqual(new Set([image.getAttribute("src")]))
  fireEvent.error(image)
  expect(screen.getByRole("img", { name: "Example logo fallback" })).toBeTruthy()
  expect(activeUrls.size).toBe(0)
})
