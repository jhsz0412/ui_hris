import { Moon, Sun } from "lucide-react"
import { useTheme } from "@/app/providers/theme"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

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
      ? <Sun aria-hidden="true"/>
      : <Moon aria-hidden="true"/>}
  </Button>
}
