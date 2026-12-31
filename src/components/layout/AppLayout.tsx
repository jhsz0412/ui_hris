import { LoadingState } from "@/components/ui/loading-state"
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react"
import { Menu, X } from "lucide-react"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import AccountMenu from "@/components/layout/AccountMenu"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/ui/theme-toggle"
import { cn } from "@/lib/utils"
import { lockBodyScroll } from "@/lib/body-scroll-lock"
import { useAccount } from "@/features/auth/hooks/use-account"
import SidebarNavigation from "@/features/navigation/components/SidebarNavigation"
import CompanySwitcher from "@/features/organization/companies/CompanySwitcher"
import CompanyLogo from "@/features/organization/companies/CompanyLogo"
import { useCompanies } from "@/features/organization/companies/company-api"
import { useCompanyId, useCompanyIds } from "@/services/company-context"

const collapsedStorageKey = "hris.sidebar.collapsed"
function readCollapsed() {
  try { return window.localStorage.getItem(collapsedStorageKey) === "true" } catch { return false }
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const { data: account } = useAccount()
  const { data: companies } = useCompanies()
  const companyId = useCompanyId()
  const companyIds = useCompanyIds()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const navigationEnabled = !!account && !account.mustChangePassword
  const company = companyIds.length === 1 ? companies?.find(item => item.id === companyId) : undefined
  const companyName = company?.displayName ?? "AgapayHR"
  const companyNameSize = companyName.length > 22
    ? "text-xs leading-tight"
    : companyName.length > 14
      ? "text-sm leading-tight"
      : "text-base"
  const sidebarLogoSize = collapsed
    ? "h-11 w-auto max-w-28 md:h-8 md:max-w-9 md:group-hover/sidebar:h-11 md:group-hover/sidebar:max-w-28"
    : "h-11 w-auto max-w-28"

  useEffect(() => {
    try { window.localStorage.setItem(collapsedStorageKey, String(collapsed)) } catch { /* Sidebar still works for this session. */ }
  }, [collapsed])
  useEffect(() => {
    if (!mobileOpen) return
    const desktop = window.matchMedia("(min-width: 48rem)")
    function closeOnDesktop() { if (desktop.matches) setMobileOpen(false) }
    if (desktop.matches) {
      closeOnDesktop()
      return
    }
    const sidebar = sidebarRef.current
    const menuButton = menuButtonRef.current
    const unlockScroll = lockBodyScroll()
    closeButtonRef.current?.focus()
    function handleKeyDown(event: KeyboardEvent) { if (event.key === "Escape") setMobileOpen(false) }
    desktop.addEventListener("change", closeOnDesktop)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      desktop.removeEventListener("change", closeOnDesktop)
      document.removeEventListener("keydown", handleKeyDown)
      unlockScroll()
      const active = document.activeElement
      if (!desktop.matches && (!active || active === document.body || sidebar?.contains(active))) menuButton?.focus()
    }
  }, [mobileOpen])

  return <div className="min-h-screen bg-canvas md:flex">
    <a href="#main-content" className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to main content</a>
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card px-4 md:hidden">
      <Button ref={menuButtonRef} type="button" variant="ghost" size="icon-sm" className="shrink-0 text-muted-foreground hover:bg-surface-hover"
        aria-label="Toggle navigation" aria-expanded={mobileOpen} aria-controls="mobile-navigation" onClick={() => setMobileOpen(open => !open)}><Menu /></Button>
      <strong className="truncate text-lg font-bold text-primary">AgapayHR</strong>
      <div className="ml-auto flex min-w-0 items-center gap-2"><CompanySwitcher /><ThemeToggle />{account && <AccountMenu />}</div>
    </header>
    {mobileOpen && <div aria-hidden="true" className="fixed inset-0 z-30 bg-overlay md:hidden" onClick={() => setMobileOpen(false)} />}
    <div aria-hidden="true" className={cn("hidden shrink-0 transition-[width] duration-200 md:block", collapsed ? "w-[68px]" : "w-72")} />
    <aside ref={sidebarRef} id="mobile-navigation" aria-label="Application sidebar" className={cn(
      "group/sidebar fixed inset-y-0 left-0 z-40 flex w-72 max-w-[calc(100vw-3rem)] shrink-0 flex-col overflow-hidden border-r border-border bg-card text-foreground transition-[transform,width,box-shadow] duration-200 ease-out md:max-w-none",
      mobileOpen ? "translate-x-0" : "-translate-x-full", "md:translate-x-0",
      collapsed ? "md:w-[68px] md:hover:w-72 md:hover:shadow-lg" : "md:w-72",
    )}>
      <div className={cn("flex h-16 items-center border-b border-border bg-primary/5 px-3", collapsed && "md:px-1")}>
        <div className={cn("flex min-w-0 flex-1 items-center justify-between gap-2", collapsed && "md:justify-center md:gap-0.5 md:group-hover/sidebar:justify-between md:group-hover/sidebar:gap-2")}>
          <span aria-hidden="true" className={cn("hidden size-8 shrink-0 md:block", collapsed && "md:hidden md:group-hover/sidebar:block")} />
          <div className={cn("flex min-w-0 flex-1 items-center justify-center gap-2", collapsed && "md:flex-none md:gap-0.5 md:group-hover/sidebar:flex-1 md:group-hover/sidebar:gap-2")}>
            {company?.logoUrl
              ? <CompanyLogo logoUrl={company.logoUrl} name={company.displayName} className={cn("shrink-0 rounded-[10px] bg-card object-contain", sidebarLogoSize)} />
              : <img src="/AgapayLogo.png" alt="AgapayHR" className={cn("w-auto shrink-0 rounded-[10px] object-contain", collapsed ? "h-11 md:h-8 md:group-hover/sidebar:h-11" : "h-11")} />}
            <span className={cn("min-w-0", collapsed && "md:hidden md:group-hover/sidebar:block")}>
              <strong className={cn("line-clamp-2 text-center font-bold text-primary", companyNameSize)}>{companyName}</strong>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <CompanySwitcher compact={collapsed} />
            <Button ref={closeButtonRef} type="button" variant="ghost" size="icon-sm" className="shrink-0 text-muted-foreground hover:bg-surface-hover md:hidden"
              aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X /></Button>
          </div>
        </div>
      </div>
      <SidebarNavigation enabled={navigationEnabled} collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
      <div className={cn("mt-auto border-t border-border p-3", collapsed && "md:px-2")}>
        <div className={cn("flex min-w-0 items-center gap-2 rounded-lg bg-primary/5 px-3 py-3", collapsed && "md:justify-center md:px-1 md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-3")}>
          <img src="/AgapayLogo.png" alt="AgapayHR" className={cn("w-auto shrink-0 rounded-[10px] object-contain", collapsed ? "h-7 md:h-6 md:group-hover/sidebar:h-7" : "h-8")} />
          <span className={cn("min-w-0", collapsed && "md:hidden md:group-hover/sidebar:block")}><span className="block truncate text-xs font-semibold text-foreground">AgapayHR</span><span className="block truncate text-[10px] text-muted-foreground">People operations</span></span>
        </div>
      </div>
    </aside>
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-20 h-16 border-b border-border bg-card px-4 sm:px-6 lg:px-8">
        <div className="flex h-full w-full items-center gap-3">
          <Button type="button" variant="ghost" size="icon-sm" className="hidden shrink-0 text-muted-foreground hover:bg-surface-hover md:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={collapsed} aria-controls="mobile-navigation"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed(current => !current)}><Menu /></Button>
          <div className="mx-auto flex min-w-0 w-full max-w-6xl flex-1 items-center justify-between gap-3">
            <Breadcrumbs enabled={navigationEnabled} />
            <div className="ml-auto hidden items-center gap-2 md:flex"><ThemeToggle />{account && <AccountMenu />}</div>
          </div>
          <span aria-hidden="true" className="hidden size-7 shrink-0 md:block" />
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 p-4 outline-none sm:p-6 lg:p-8">
        <Suspense fallback={<LoadingState>Loading page…</LoadingState>}>{children}</Suspense>
      </main>
    </div>
  </div>
}
