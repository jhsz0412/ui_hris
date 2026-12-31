import { LoadingState } from "@/components/ui/loading-state"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { usePermission } from "@/features/auth/hooks/use-account"
import { historyApi as api } from "./history-api"

const planStates = ["", "Draft", "Active", "Under review", "Completed", "Extended", "Cancelled"]

export function PerformanceHistoryPanel({ company, employee }: { company: string; employee: string }) {
  const evaluations = usePermission("performance.evaluations.read")
  const plans = usePermission("performance.plans.read")
  const movementRead = usePermission("personnel.movements.read")
  const movementManage = usePermission("personnel.movements.manage")
  const movements = movementRead && movementManage
  const query = useQuery({ queryKey: ["performance", company, "history", employee],
    queryFn: ({ signal }) => api.employee(company, employee, signal) })
  if (query.error) return <Alert variant="destructive">{query.error.message}</Alert>
  if (query.isPending) return <LoadingState className="p-0">Loading performance history…</LoadingState>
  const history = query.data

  return <section className="space-y-4" aria-label="Performance history">
    <h3 className="text-base font-medium">Released evaluations</h3>
    {!history.results.length && <p className="text-muted-foreground">No released evaluation history.</p>}
    {history.results.map(result => <article className="space-y-2 rounded-lg border p-3" key={result.resultId}>
      <h4 className="font-medium">{result.periodName} · {result.evaluationType} · Final version {result.version}</h4>
      <p>{result.rating.toFixed(2)} · {result.classification} · Released {new Date(result.releasedAtUtc).toLocaleDateString()}</p>
      {result.personnelRecommendation && <p>{result.personnelRecommendation === 1 ? "Promotion recommended" : "Regularization recommended"}</p>}
      {result.recommendations && <p className="whitespace-pre-wrap">{result.recommendations}</p>}
      <div className="flex flex-wrap gap-3">
        {evaluations && <Link className="text-sm underline" to={"/performance/evaluations?evaluation=" + result.evaluationId}>Open evaluation</Link>}
        {movements && (result.probationary || result.personnelRecommendation) && <Link className="text-sm underline"
          to={"/personnel/movements?" + new URLSearchParams({ employee, performance: result.resultId })}>Prepare movement</Link>}
      </div>
    </article>)}
    <h3 className="text-base font-medium">Improvement plans</h3>
    {!history.plans.length && <p className="text-muted-foreground">No activated improvement plans.</p>}
    {history.plans.map(plan => <article className="rounded-lg border p-3" key={plan.id}>
      <h4 className="font-medium">{plan.title} · {planStates[plan.status]}</h4>
      <p>{plan.start} to {plan.target}</p>
      {plans && <Link className="text-sm underline" to={"/performance/plans?employee=" + employee + "&plan=" + plan.id}>Open plan</Link>}
    </article>)}
  </section>
}
