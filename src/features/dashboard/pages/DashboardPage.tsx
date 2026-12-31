import { ArrowRight, KeyRound } from "lucide-react"
import { moduleRoutes } from "@/app/config/modules"
import { Link } from "react-router-dom"
import { Card } from "@/components/ui/card"
import { PageHeader } from "@/components/ui/page-header"
import { useAccount } from "@/features/auth/hooks/use-account"

export default function DashboardPage() {
  const { data: account } = useAccount()
  if (!account) return null

  const actions = [
    { to: "/account", title: "Account settings", detail: "View your profile or change your password.", icon: KeyRound },
    ...moduleRoutes
      .filter(route => account.permissions.includes(route.permission))
      .map(({ path, title, detail, icon }) => ({ to: path, title, detail, icon })),
  ]

  return <div className="space-y-6">
    <PageHeader title="Dashboard" />
    <section className="flex items-center gap-4 rounded-xl border border-primary/20 bg-accent p-5">
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
        {account.username.slice(0, 2).toUpperCase()}
      </span>
      <div className="min-w-0">
        <h2 className="break-words text-lg font-semibold text-foreground">Welcome, {account.username}</h2>
        <p className="text-sm text-muted-foreground">{account.roles.join(", ") || "No roles assigned"}</p>
      </div>
    </section>
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-foreground">Quick links</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {actions.map(({ to, title, detail, icon: Icon }) => (
          <Card key={to} className="group transition-colors hover:border-primary/40 hover:bg-surface-hover focus-within:ring-3 focus-within:ring-ring/50">
            <Link to={to} className="block">
              <div className="flex items-center gap-4 p-4">
                <Icon className="shrink-0 text-primary" size={20} aria-hidden="true"/>
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{title}</p>
                  <p className="text-sm text-muted-foreground">{detail}</p>
                </div>
                <ArrowRight className="ml-auto shrink-0 text-muted-foreground transition-colors group-hover:text-primary" size={18} aria-hidden="true"/>
              </div>
            </Link>
          </Card>
        ))}
      </div>
    </section>
  </div>
}
