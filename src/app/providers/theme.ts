import { createContext, useContext } from "react"

export type Theme = "light" | "dark"

export const themeStorageKey = "hris.theme"

export type ThemeContextValue = {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function readStoredTheme(): Theme {
  if (typeof window === "undefined") return "light"
  try {
    return window.localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light"
  } catch {
    return "light"
  }
}

export function applyThemeToDocument(theme: Theme) {
  if (typeof document === "undefined") return
  document.documentElement.classList.toggle("dark", theme === "dark")
  document.documentElement.style.colorScheme = theme
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error("useTheme must be used within ThemeProvider")
  return context
}
