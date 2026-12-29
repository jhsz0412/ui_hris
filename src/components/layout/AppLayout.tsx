import { Suspense, useEffect, useRef, useState, type ReactNode } from "react"
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react"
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
  const company = companies?.find(item => item.id === companyId)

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
    <header className="flex items-center gap-3 border-b border-border bg-card px-4 py-3 md:hidden">
      <Button ref={menuButtonRef} type="button" variant="ghost" size="icon-sm" className="shrink-0 text-muted-foreground hover:bg-surface-hover"
        aria-label="Toggle navigation" aria-expanded={mobileOpen} aria-controls="mobile-navigation" onClick={() => setMobileOpen(open => !open)}><Menu /></Button>
      <strong className="text-lg font-bold text-primary">HRIS</strong>
      <div className="ml-auto flex min-w-0 items-center gap-2"><CompanySwitcher /><ThemeToggle />{account && <AccountMenu />}</div>
    </header>
    {mobileOpen && <div aria-hidden="true" className="fixed inset-0 z-30 bg-overlay md:hidden" onClick={() => setMobileOpen(false)} />}
    <div aria-hidden="true" className={cn("hidden shrink-0 transition-[width] duration-200 md:block", collapsed ? "w-[68px]" : "w-64")} />
    <aside ref={sidebarRef} id="mobile-navigation" aria-label="Application sidebar" className={cn(
      "group/sidebar fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col overflow-hidden border-r border-border bg-card text-foreground transition-[transform,width,box-shadow] duration-200 ease-out",
      mobileOpen ? "translate-x-0" : "-translate-x-full", "md:translate-x-0",
      collapsed ? "md:w-[68px] md:hover:w-64 md:hover:shadow-lg" : "md:w-64",
    )}>
      <div className={cn("space-y-3 border-b border-border bg-primary/5 px-3 py-3", collapsed && "md:px-2")}>
        <div className="flex items-center justify-end">
          <Button type="button" variant="ghost" size="icon-sm" className="hidden shrink-0 text-muted-foreground hover:bg-surface-hover md:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={collapsed} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed(current => !current)}>{collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}</Button>
          <Button ref={closeButtonRef} type="button" variant="ghost" size="icon-sm" className="shrink-0 text-muted-foreground hover:bg-surface-hover md:hidden"
            aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X /></Button>
        </div>
        <div className={cn("flex min-w-0 items-center justify-center gap-2", collapsed && "md:gap-1 md:group-hover/sidebar:gap-2")}>
          {companyIds.length === 1 && company?.logoUrl
            ? <CompanyLogo logoUrl={company.logoUrl} name={company.displayName} className={cn("size-9 shrink-0 rounded-lg bg-card", collapsed && "md:size-6 md:group-hover/sidebar:size-9")} />
            : <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-base font-bold text-primary", collapsed && "md:size-6 md:group-hover/sidebar:size-9")} role="img" aria-label="HRIS logo">H</span>}
          <strong className={cn("max-w-full truncate text-lg font-bold text-primary", collapsed && "md:hidden md:group-hover/sidebar:inline")}>{companyIds.length === 1 ? company?.displayName ?? "HRIS" : "HRIS"}</strong>
          <CompanySwitcher compact={collapsed} />
        </div>
      </div>
      <SidebarNavigation enabled={navigationEnabled} collapsed={collapsed} onNavigate={() => setMobileOpen(false)} />
      <div className={cn("mt-auto border-t border-border p-3", collapsed && "md:px-2")}>
        <div className={cn("flex min-w-0 items-center gap-2 rounded-lg bg-primary/5 px-3 py-3", collapsed && "md:justify-center md:px-1 md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-3")}>
          {companyIds.length === 1 && companies?.find(company => company.id === companyIds[0])?.logoUrl
            ? <CompanyLogo logoUrl={companies.find(company => company.id === companyIds[0])?.logoUrl ?? null} name={companies.find(company => company.id === companyIds[0])?.displayName ?? "Company"} className="size-8 shrink-0 rounded-lg bg-card" />
            : <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">H</span>}
          <span className={cn("min-w-0", collapsed && "md:hidden md:group-hover/sidebar:block")}><span className="block truncate text-xs font-semibold text-foreground">HRIS</span><span className="block truncate text-[10px] text-muted-foreground">People operations</span></span>
        </div>
      </div>
    </aside>
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="border-b border-border bg-card px-4 py-3 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3">
          <Breadcrumbs enabled={navigationEnabled} />
          <div className="ml-auto hidden items-center gap-2 md:flex"><ThemeToggle />{account && <AccountMenu />}</div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 p-4 outline-none sm:p-6 lg:p-8">
        <Suspense fallback={<p role="status">Loading page…</p>}>{children}</Suspense>
      </main>
    </div>
  </div>
}
