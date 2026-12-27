import { Suspense, useEffect, useRef, useState, type ReactNode } from "react"
import { useMutation } from "@tanstack/react-query"
import { NavLink } from "react-router-dom"
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, UserRound, X } from "lucide-react"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/ui/theme-toggle"
import { cn } from "@/lib/utils"
import { accounts } from "@/features/auth/api/accounts"
import { useAccount } from "@/features/auth/hooks/use-account"
import SidebarNavigation from "@/features/navigation/components/SidebarNavigation"
import CompanySwitcher from "@/features/organization/companies/CompanySwitcher"

const collapsedStorageKey = "hris.sidebar.collapsed"

function readCollapsed() {
  try {
    return window.localStorage.getItem(collapsedStorageKey) === "true"
  } catch {
    return false
  }
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const { data: account } = useAccount()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const logout = useMutation({ mutationFn: accounts.logout })
  const navigationEnabled = !!account && !account.mustChangePassword
  const labelVisibility = collapsed ? "md:hidden md:group-hover/sidebar:inline" : undefined

  useEffect(() => {
    try {
      window.localStorage.setItem(collapsedStorageKey, String(collapsed))
    } catch {
      // Ignore storage errors. The sidebar still works for this session.
    }
  }, [collapsed])

  useEffect(() => {
    if (!mobileOpen) return
    const previousOverflow = document.body.style.overflow
    const sidebar = sidebarRef.current
    const menuButton = menuButtonRef.current
    document.body.style.overflow = "hidden"
    closeButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false)
    }
    document.addEventListener("keydown", handleKeyDown)

    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = previousOverflow
      const active = document.activeElement
      if (!active || active === document.body || sidebar?.contains(active))
        menuButton?.focus()
    }
  }, [mobileOpen])

  return <div className="min-h-screen bg-canvas md:flex">
    <a href="#main-content"
      className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
      Skip to main content
    </a>

    <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 md:hidden">
      <Button ref={menuButtonRef} type="button" variant="ghost" size="icon-sm"
        className="shrink-0 text-muted-foreground hover:bg-surface-hover"
        aria-label="Toggle navigation" aria-expanded={mobileOpen} aria-controls="mobile-navigation"
        onClick={() => setMobileOpen(open => !open)}>
        <Menu />
      </Button>
      <strong className="text-lg font-bold text-primary">HRIS</strong>
      <CompanySwitcher />
      <div className="ml-auto flex min-w-0 items-center gap-2">
        {account && <span className="truncate text-sm text-muted-foreground">{account.username}</span>}
        <ThemeToggle />
      </div>
    </header>

    {mobileOpen && <div aria-hidden="true" className="fixed inset-0 z-30 bg-overlay md:hidden"
      onClick={() => setMobileOpen(false)} />}

    <div aria-hidden="true" className={cn(
      "hidden shrink-0 transition-[width] duration-200 md:block",
      collapsed ? "w-[68px]" : "w-64",
    )} />

    <aside ref={sidebarRef} id="mobile-navigation" aria-label="Application sidebar" className={cn(
      "group/sidebar fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col overflow-hidden border-r border-border bg-card text-foreground transition-[transform,width,box-shadow] duration-200 ease-out",
      mobileOpen ? "translate-x-0" : "-translate-x-full",
      "md:translate-x-0",
      collapsed
        ? "md:w-[68px] md:hover:w-64 md:hover:shadow-lg"
        : "md:w-64",
    )}>
      <div className={cn("flex items-center gap-2 px-4 py-4", collapsed && "md:flex-col md:gap-2 md:px-2")}>
        <div className={cn("flex min-w-0 flex-1 items-center gap-2", collapsed && "md:flex-none md:justify-center")}>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-base font-bold text-primary"
            role="img" aria-label="HRIS logo">H</span>
          <strong className={cn("truncate text-xl font-bold text-primary", collapsed && "md:hidden md:group-hover/sidebar:inline")}>
            HRIS
          </strong>
        </div>
        <Button type="button" variant="ghost" size="icon-sm"
          className="hidden shrink-0 text-muted-foreground hover:bg-surface-hover md:inline-flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed(current => !current)}>
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
        </Button>
        <Button ref={closeButtonRef} type="button" variant="ghost" size="icon-sm"
          className="shrink-0 text-muted-foreground hover:bg-surface-hover md:hidden"
          aria-label="Close navigation" onClick={() => setMobileOpen(false)}>
          <X />
        </Button>
      </div>

      <div className={cn("px-3 pb-2", collapsed && "md:px-2")}>
        <NavLink to="/account" onClick={() => setMobileOpen(false)} className={({ isActive }) => cn(
          "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          collapsed && "md:justify-center md:px-0 md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-3",
          isActive
            ? "bg-accent text-accent-foreground"
            : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
        )}>
          <UserRound size={16} aria-hidden="true" className="shrink-0" />
          <span className={cn("whitespace-nowrap", collapsed && "md:hidden md:group-hover/sidebar:block")}>Account</span>
        </NavLink>
      </div>

      <SidebarNavigation enabled={navigationEnabled} collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />

      <div className={cn("border-t border-border p-3", collapsed && "md:px-2")}>
        {account && <p className={cn("mb-2 truncate px-2 text-xs text-muted-foreground",
          collapsed && "md:hidden md:group-hover/sidebar:block")}>{account.username}</p>}
        <Button type="button" variant="ghost" disabled={logout.isPending} onClick={() => logout.mutate()}
          className={cn("w-full justify-start text-muted-foreground hover:bg-surface-hover hover:text-foreground",
            collapsed && "md:justify-center md:px-0 md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-2.5")}>
          <LogOut />
          <span className={cn("whitespace-nowrap", labelVisibility)}>
            {logout.isPending ? "Signing out…" : "Sign out"}
          </span>
        </Button>
      </div>
    </aside>

    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6">
        <div className="hidden md:block"><CompanySwitcher /></div>
        <Breadcrumbs enabled={navigationEnabled} />
        <ThemeToggle />
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 p-4 outline-none sm:p-6 lg:p-8">
        <Suspense fallback={<p role="status">Loading page…</p>}>{children}</Suspense>
      </main>
    </div>
  </div>
}
