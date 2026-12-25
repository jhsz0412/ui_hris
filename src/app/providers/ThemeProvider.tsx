import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { ThemeContext, applyThemeToDocument, readStoredTheme, themeStorageKey, type Theme } from "./theme"

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(readStoredTheme)

  useEffect(() => {
    applyThemeToDocument(theme)
    try {
      window.localStorage.setItem(themeStorageKey, theme)
    } catch {
      // Storage may be disabled; the theme still applies for this session.
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme(current => current === "dark" ? "light" : "dark")
  }, [])

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, toggleTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
