import { Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"
import { useTheme } from "@/app/providers/theme"
import { Button } from "@/components/ui/button"

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === "dark"
  const label = isDark ? "Switch to light mode" : "Switch to dark mode"

  return <Button
    type="button"
    variant="ghost"
    size="icon-sm"
    className={cn("shrink-0 text-muted-foreground hover:bg-surface-hover hover:text-foreground", className)}
    aria-label={label}
    title={label}
    onClick={toggleTheme}
  >
    {isDark
      ? <span key="sun" className="animate-theme-icon"><Sun aria-hidden="true"/></span>
      : <span key="moon" className="animate-theme-icon"><Moon aria-hidden="true"/></span>}
  </Button>
}
