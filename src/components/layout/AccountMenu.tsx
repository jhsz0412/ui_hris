import { LoadingState } from "@/components/ui/loading-state"
import { useEffect, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { useLocation, Link } from "react-router-dom"
import { LogOut, UserRound } from "lucide-react"
import { accounts } from "@/features/auth/api/accounts"
import { useAccount } from "@/features/auth/hooks/use-account"
import { getEmployee } from "@/features/organization/employees/api/employee-api"
import { useCompanyId } from "@/services/company-context"
import { useCompanies } from "@/features/organization/companies/company-api"
import { Button } from "@/components/ui/button"

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join("") || "U"
}

export default function AccountMenu() {
  const detailsRef = useRef<HTMLDetailsElement>(null)
  const location = useLocation()
  const { data: account } = useAccount()
  const companyId = useCompanyId()
  const companies = useCompanies()
  const employee = useQuery({
    queryKey: ["identity", "me", "employee", account?.employeeId, companyId],
    queryFn: ({ signal }) => getEmployee(account!.employeeId!, signal),
    enabled: !!account?.employeeId && !!companyId,
    retry: false,
  })
  const name = employee.data ? `${employee.data.firstName} ${employee.data.lastName}`.trim() : account?.username ?? "Account"
  const company = companies.data?.find(item => item.id === companyId)
  useEffect(() => {
    function closeOnOutsidePointer(event: PointerEvent) {
      const details = detailsRef.current
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false
    }

    function closeOnEscape(event: KeyboardEvent) {
      const details = detailsRef.current
      if (event.key !== "Escape" || !details?.open) return
      details.open = false
      details.querySelector<HTMLElement>("summary")?.focus()
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer)
    document.addEventListener("keydown", closeOnEscape)
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer)
      document.removeEventListener("keydown", closeOnEscape)
    }
  }, [])
  useEffect(() => {
    if (detailsRef.current) detailsRef.current.open = false
  }, [location])

  return <details ref={detailsRef} className="group/account relative">
    <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg p-1.5 outline-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
      {employee.data?.profilePhoto
        ? <img src={employee.data.profilePhoto} alt="" className="size-8 rounded-full object-cover" />
        : <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{initials(name)}</span>}
      <span className="hidden max-w-40 truncate text-sm font-medium sm:block">{name}</span>
      <span className="sr-only">Open profile menu</span>
    </summary>
    <div className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-2 text-card-foreground shadow-xl">
      <div className="flex items-center gap-3 border-b border-border px-3 py-3">
        {employee.data?.profilePhoto
          ? <img src={employee.data.profilePhoto} alt="" className="size-11 rounded-full object-cover" />
          : <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">{initials(name)}</span>}
        <div className="min-w-0"><p className="truncate font-semibold">{name}</p><p className="truncate text-xs text-muted-foreground">{employee.data?.workEmail || account?.username}</p></div>
      </div>
      {employee.isPending && account?.employeeId && companyId && <LoadingState className="px-3 py-2 text-xs">Loading employee details…</LoadingState>}
      <dl className="space-y-1 px-3 py-3 text-xs">
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Employee number</dt><dd>{employee.data?.employeeNumber ?? "—"}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Position</dt><dd className="text-right">{employee.data?.positionName ?? "—"}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Department</dt><dd className="text-right">{employee.data?.departmentName ?? "—"}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Assigned company</dt><dd className="text-right">{company?.displayName ?? "—"}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Roles</dt><dd className="text-right">{account?.roles.join(", ") || "—"}</dd></div>
      </dl>
      {employee.isError && <p role="status" className="border-0 bg-transparent px-3 pt-0 pb-2 text-xs text-muted-foreground">Additional employee details are unavailable.</p>}
      <div className="border-t border-border pt-1">
        <Link to="/account" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-surface-hover"><UserRound size={16} aria-hidden="true" />My Profile</Link>
        <Link to="/account#password" className="block rounded-lg px-3 py-2 text-sm hover:bg-surface-hover">Change Password</Link>
        <Button type="button" variant="ghost" className="w-full justify-start" onClick={() => void accounts.logout()}><LogOut aria-hidden="true" />Sign out</Button>
      </div>
    </div>
  </details>
}
