import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ThemeContext, applyThemeToDocument, readStoredTheme, themeStorageKey, type Theme } from "./theme"

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(readStoredTheme)
  const previousTheme = useRef(theme)

  useEffect(() => {
    const changed = previousTheme.current !== theme
    const root = document.documentElement
    if (changed) {
      root.classList.add("theme-transition")
      // Establish the transition styles before changing the theme class.
      void root.offsetHeight
    }
    applyThemeToDocument(theme)
    previousTheme.current = theme
    const timeout = changed ? window.setTimeout(() => root.classList.remove("theme-transition"), 620) : undefined
    try {
      window.localStorage.setItem(themeStorageKey, theme)
    } catch {
      // Storage may be disabled; the theme still applies for this session.
    }
    return () => { if (timeout !== undefined) window.clearTimeout(timeout) }
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme(current => current === "dark" ? "light" : "dark")
  }, [])

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, toggleTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
