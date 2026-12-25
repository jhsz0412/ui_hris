import { afterEach, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import ThemeProvider from "@/app/providers/ThemeProvider"
import { themeStorageKey, useTheme } from "@/app/providers/theme"
import { ThemeToggle } from "@/components/ui/theme-toggle"

function ThemeHarness() {
  const { theme } = useTheme()
  return <>
    <span data-testid="current-theme">{theme}</span>
    <ThemeToggle/>
  </>
}

function renderTheme() {
  return render(<ThemeProvider><ThemeHarness/></ThemeProvider>)
}

afterEach(() => {
  localStorage.clear()
  document.documentElement.classList.remove("dark")
  document.documentElement.style.colorScheme = ""
  vi.restoreAllMocks()
})

it("defaults to light mode, persists it, and toggles both ways", () => {
  renderTheme()

  expect(screen.getByTestId("current-theme").textContent).toBe("light")
  expect(document.documentElement.classList.contains("dark")).toBe(false)
  expect(localStorage.getItem(themeStorageKey)).toBe("light")

  const toggle = screen.getByRole("button", { name: "Switch to dark mode" })
  expect(toggle.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true")
  fireEvent.click(toggle)

  expect(screen.getByTestId("current-theme").textContent).toBe("dark")
  expect(document.documentElement.classList.contains("dark")).toBe(true)
  expect(document.documentElement.style.colorScheme).toBe("dark")
  expect(localStorage.getItem(themeStorageKey)).toBe("dark")

  fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }))
  expect(screen.getByTestId("current-theme").textContent).toBe("light")
  expect(document.documentElement.classList.contains("dark")).toBe(false)
  expect(localStorage.getItem(themeStorageKey)).toBe("light")
})

it("restores a stored dark preference and ignores invalid stored values", () => {
  localStorage.setItem(themeStorageKey, "dark")
  const { unmount } = renderTheme()

  expect(screen.getByTestId("current-theme").textContent).toBe("dark")
  expect(document.documentElement.classList.contains("dark")).toBe(true)
  expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeTruthy()
  unmount()

  document.documentElement.classList.remove("dark")
  localStorage.setItem(themeStorageKey, "system")
  renderTheme()

  expect(screen.getByTestId("current-theme").textContent).toBe("light")
  expect(document.documentElement.classList.contains("dark")).toBe(false)
  expect(localStorage.getItem(themeStorageKey)).toBe("light")
})

it("still works when localStorage is unavailable", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("Storage blocked")
  })
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Storage blocked")
  })

  renderTheme()
  expect(screen.getByTestId("current-theme").textContent).toBe("light")

  fireEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }))
  expect(screen.getByTestId("current-theme").textContent).toBe("dark")
  expect(document.documentElement.classList.contains("dark")).toBe(true)
})
