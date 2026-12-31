import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

/** Grid for headline metrics on overview and dashboard pages. Not for directory pages. */
export function StatGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <dl className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-3", className)}>{children}</dl>
}

export function StatCard({ label, value, href, hint }: {
  label: string
  value: React.ReactNode
  href?: string
  hint?: string
}) {
  return <div data-slot="stat-card" className={cn(
    "relative rounded-xl border border-border bg-card p-4",
    href && "transition-colors hover:bg-surface-hover focus-within:ring-3 focus-within:ring-ring/50",
  )}>
    <dt className="text-sm text-muted-foreground">
      {href ? <Link to={href} className="font-medium text-primary outline-none hover:underline after:absolute after:inset-0">{label}</Link> : label}
    </dt>
    <dd className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value ?? "—"}</dd>
    {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
  </div>
}
