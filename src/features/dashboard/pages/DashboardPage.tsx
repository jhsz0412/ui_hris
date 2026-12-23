import { ArrowRight, KeyRound } from "lucide-react"
import { moduleRoutes } from "@/app/config/modules"
import { Link } from "react-router-dom"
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

  return <>
    <h1>Dashboard</h1>
    <section className="my-6 flex items-center gap-4 rounded-xl bg-teal-50 p-5 text-teal-950">
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-teal-800 text-lg font-semibold text-white">
        {account.username.slice(0, 2).toUpperCase()}
      </span>
      <div className="min-w-0">
        <h2 className="break-words text-lg font-semibold">Welcome, {account.username}</h2>
        <p className="text-sm text-teal-800">{account.roles.join(", ") || "No roles assigned"}</p>
      </div>
    </section>
    <h2 className="mb-3 font-semibold">Quick links</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      {actions.map(({ to, title, detail, icon: Icon }) =>
        <Link key={to} to={to} className="flex items-center gap-4 rounded-xl border border-slate-200 p-4 hover:border-teal-600 focus-visible:outline-teal-600">
          <Icon className="shrink-0 text-teal-700" size={20}/>
          <div>
            <p className="font-medium">{title}</p>
            <p className="text-sm text-slate-600">{detail}</p>
          </div>
          <ArrowRight className="ml-auto shrink-0 text-slate-500" size={18}/>
        </Link>
      )}
    </div>
  </>
}
