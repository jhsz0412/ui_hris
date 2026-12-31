import { LoadingState } from "@/components/ui/loading-state"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Building2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { SearchInput } from "@/components/ui/search-input"
import { companyContext, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { useAccount } from "@/features/auth/hooks/use-account"
import CompanyLogo from "./CompanyLogo"
import { useCompanies } from "./company-api"

export default function CompanySwitcher({ compact = false }: { compact?: boolean }) {
  const companyIds = useCompanyIds()
  const writeCompanyId = useWriteCompanyId()
  const account = useAccount()
  const companies = useCompanies()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [position, setPosition] = useState({ top: 8, left: 8 })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!companies.data || account.isPending) return
    const authorized = new Set(companies.data.map(company => company.id))
    const valid = companyIds.filter(id => authorized.has(id))
    if (valid.length !== companyIds.length) companyContext.selectMany(valid)
    else if (companyIds.length === 0) {
      const employeeCompanyId = account.data?.defaultCompanyId
      if (employeeCompanyId && authorized.has(employeeCompanyId)) companyContext.selectMany([employeeCompanyId])
      else if (companies.data.length === 1) companyContext.selectMany([companies.data[0].id])
    }
  }, [companyIds, companies.data, account.data, account.isPending])
  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !popoverRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target))
        setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus() }
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => { document.removeEventListener("pointerdown", onPointerDown); document.removeEventListener("keydown", onKeyDown) }
  }, [open])
  useLayoutEffect(() => {
    if (!open) return
    function placePopover() {
      const trigger = triggerRef.current
      const popover = popoverRef.current
      if (!trigger || !popover) return
      const bounds = trigger.getBoundingClientRect()
      const width = Math.min(popover.offsetWidth, window.innerWidth - 16)
      const height = Math.min(popover.offsetHeight, window.innerHeight - 16)
      const desktop = window.matchMedia("(min-width: 768px)").matches
      const rightSide = bounds.right + 8
      const left = desktop && rightSide + width <= window.innerWidth - 8
        ? rightSide
        : Math.max(8, Math.min(bounds.right - width, window.innerWidth - width - 8))
      const top = Math.max(8, Math.min(desktop ? bounds.top : bounds.bottom + 8, window.innerHeight - height - 8))
      setPosition(current => current.left === left && current.top === top ? current : { left, top })
    }
    placePopover()
    window.addEventListener("resize", placePopover)
    window.addEventListener("scroll", placePopover, true)
    return () => {
      window.removeEventListener("resize", placePopover)
      window.removeEventListener("scroll", placePopover, true)
    }
  }, [open, companies.data, companies.isPending, companies.isError, companyIds.length])
  const selected = companies.data?.filter(company => companyIds.includes(company.id)) ?? []
  const term = search.trim().toLocaleLowerCase()
  const matches = companies.data?.filter(company => `${company.displayName} ${company.code}`.toLocaleLowerCase().includes(term)) ?? []
  const count = companyIds.length
  const toggle = (id: string, checked: boolean) => companyContext.selectMany(
    checked ? [...companyIds, id] : companyIds.filter(selectedId => selectedId !== id),
  )
  return <div className="relative shrink-0">
    <Button ref={triggerRef} type="button" variant="ghost" size={compact ? "icon-xs" : "icon-sm"} disabled={companies.isPending}
        aria-label={`Company selector, ${count} selected`} aria-expanded={open} aria-haspopup="dialog"
      title={`${count} ${count === 1 ? "company" : "companies"} selected`} onClick={() => { if (!open) setSearch(""); setOpen(!open) }}>
      <Building2 aria-hidden="true" />
      <span className="absolute -right-1 -top-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground">{count}</span>
    </Button>
    {open && createPortal(<div ref={popoverRef} role="dialog" aria-label="Select companies"
      style={{ top: position.top, left: position.left }}
      className="fixed z-[100] max-h-[calc(100vh-1rem)] w-[min(18rem,calc(100vw-1rem))] overflow-y-auto rounded-xl border border-border bg-card p-3 text-card-foreground shadow-2xl">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">Companies</p>
        <div className="flex gap-1"><Button size="xs" variant="ghost" onClick={() => companyContext.selectMany(companies.data?.map(company => company.id) ?? [])}>Select all</Button>
          <Button size="xs" variant="ghost" onClick={() => companyContext.selectMany([])}>Clear all</Button></div>
      </div>
      {(companies.data?.length ?? 0) > 8 && <SearchInput label="Search companies" placeholder="Name or company code"
        value={search} onChange={setSearch} inputClassName="h-8" className="mb-2" />}
      {companies.isPending && <LoadingState className="px-2 py-3">Loading companies…</LoadingState>}
      {companies.isError && <div className="space-y-2 px-2 py-2 text-sm text-destructive"><p>Companies could not be loaded.</p><Button size="sm" variant="outline" onClick={() => void companies.refetch()}>Retry</Button></div>}
      {companies.data?.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">No companies are available.</p>}
      {term && matches.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">No matching companies.</p>}
      {matches.map(company => <div key={company.id} className="flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-surface-hover">
        {company.logoUrl
          ? <CompanyLogo logoUrl={company.logoUrl} name={company.displayName} className="size-8 shrink-0 rounded-lg bg-muted" />
          : <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">H</span>}
        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{company.displayName}</span><span className="block text-xs text-muted-foreground">{company.code}</span></span>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {count > 1 && <label className="flex items-center gap-1 text-[11px] text-muted-foreground"><input type="radio" name="write-company" aria-label={`Use ${company.displayName} for new records`} checked={writeCompanyId === company.id} onChange={() => companyContext.selectWriteCompany(company.id)} />Write</label>}
          <Checkbox checked={companyIds.includes(company.id)} aria-label={company.displayName}
            onChange={event => toggle(company.id, event.target.checked)} />
        </div>
      </div>)}
      {count > 1 && <p className="mt-2 border-t border-border px-2 pt-2 text-xs text-muted-foreground">New records use {selected.find(company => company.id === writeCompanyId)?.displayName ?? "the company you choose above"}.</p>}
    </div>, document.body)}
    {companies.isError && <span className="sr-only">Company list unavailable. Open the selector to retry.</span>}
  </div>
}
