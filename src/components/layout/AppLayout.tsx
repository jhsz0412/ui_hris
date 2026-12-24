import { Suspense, useEffect, useState, type ReactNode } from "react"
import { useMutation } from "@tanstack/react-query"
import { NavLink } from "react-router-dom"
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, UserRound, X } from "lucide-react"
import Breadcrumbs from "@/components/layout/Breadcrumbs"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { accounts } from "@/features/auth/api/accounts"
import { useAccount } from "@/features/auth/hooks/use-account"
import SidebarNavigation from "@/features/navigation/components/SidebarNavigation"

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
  const logout = useMutation({ mutationFn: accounts.logout })
  const navigationEnabled = !!account && !account.mustChangePassword

  useEffect(() => {
    try {
      window.localStorage.setItem(collapsedStorageKey, String(collapsed))
    } catch {
      // Ignore storage errors. The sidebar still works for this session.
    }
  }, [collapsed])

  const labelVisibility = collapsed ? "md:hidden md:group-hover/sidebar:inline" : undefined

  return <div className="min-h-screen bg-slate-50 md:flex">
    <header className="flex items-center gap-3 border-b border-slate-800 bg-slate-950 px-4 py-3 text-white md:hidden">
      <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 text-slate-200 hover:bg-slate-800"
        aria-label="Toggle navigation" onClick={() => setMobileOpen(open => !open)}>
        <Menu/>
      </Button>
      <strong className="text-lg text-teal-300">HRIS</strong>
      {account && <span className="ml-auto truncate text-sm text-slate-300">{account.username}</span>}
    </header>

    {mobileOpen && <div aria-hidden="true" className="fixed inset-0 z-30 bg-slate-950/60 md:hidden"
      onClick={() => setMobileOpen(false)}/>}

    <div aria-hidden="true" className={cn(
      "hidden shrink-0 transition-[width] duration-200 md:block",
      collapsed ? "w-[68px]" : "w-64",
    )}/>

    <aside className={cn(
      "group/sidebar fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col overflow-hidden bg-slate-950 text-slate-100 transition-[transform,width,box-shadow] duration-200 ease-out",
      mobileOpen ? "translate-x-0" : "-translate-x-full",
      "md:translate-x-0",
      collapsed
        ? "md:w-[68px] md:hover:w-64 md:hover:shadow-2xl md:hover:shadow-slate-950/40"
        : "md:w-64",
    )}>
      <div className={cn("flex items-center gap-2 px-4 py-4", collapsed && "md:flex-col md:gap-2 md:px-2")}>
        <div className={cn("flex min-w-0 flex-1 items-center gap-2", collapsed && "md:flex-none md:justify-center")}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500/20 text-base font-bold text-teal-300"
            role="img" aria-label="HRIS logo">H</span>
          <strong className={cn("truncate text-xl text-teal-300", collapsed && "md:hidden md:group-hover/sidebar:inline")}>
            HRIS
          </strong>
        </div>
        <Button type="button" variant="ghost" size="icon-sm"
          className="hidden shrink-0 text-slate-300 hover:bg-slate-800 md:inline-flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed(current => !current)}>
          {collapsed ? <PanelLeftOpen/> : <PanelLeftClose/>}
        </Button>
        <Button type="button" variant="ghost" size="icon-sm" className="shrink-0 text-slate-300 hover:bg-slate-800 md:hidden"
          aria-label="Close navigation" onClick={() => setMobileOpen(false)}>
          <X/>
        </Button>
      </div>

      <div className={cn("px-3 pb-2", collapsed && "md:px-2")}>
        <NavLink to="/account" onClick={() => setMobileOpen(false)} className={({ isActive }) => cn(
          "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          collapsed && "md:justify-center md:px-0 md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-3",
          isActive ? "bg-teal-500/15 text-teal-200" : "text-slate-300 hover:bg-slate-800/80 hover:text-white",
        )}>
          <UserRound size={16} aria-hidden="true" className="shrink-0"/>
          <span className={cn("whitespace-nowrap", labelVisibility)}>Account</span>
        </NavLink>
      </div>

      <SidebarNavigation enabled={navigationEnabled} collapsed={collapsed} onNavigate={() => setMobileOpen(false)}/>

      <div className={cn("border-t border-slate-800 p-3", collapsed && "md:px-2")}>
        {account && <p className={cn("mb-2 truncate px-2 text-xs text-slate-400",
          collapsed && "md:hidden md:group-hover/sidebar:block")}>{account.username}</p>}
        <Button type="button" variant="ghost" disabled={logout.isPending} onClick={() => logout.mutate()}
          className={cn("w-full justify-start text-slate-200 hover:bg-slate-800 hover:text-white",
            collapsed && "md:justify-center md:px-0 md:group-hover/sidebar:justify-start md:group-hover/sidebar:px-2.5")}>
          <LogOut/><span className={cn("whitespace-nowrap", labelVisibility)}>
            {logout.isPending ? "Signing out…" : "Sign out"}
          </span>
        </Button>
      </div>
    </aside>

    <div className="flex min-w-0 flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <Breadcrumbs enabled={navigationEnabled}/>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
        <Suspense fallback={<p role="status">Loading page…</p>}>{children}</Suspense>
      </main>
    </div>
  </div>
}
