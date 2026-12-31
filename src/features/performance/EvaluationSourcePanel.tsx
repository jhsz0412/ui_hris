import { FormField } from "@/components/ui/form-field"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { historyApi as api, type RelatedSources } from "./history-api"

export function EvaluationSourcePanel({ company, evaluation, employee, writable, manage }: {
  company: string; evaluation: string; employee: string; writable: boolean; manage: boolean
}) {
  const profile = usePermission("employees.read")
  const files = usePermission("employees.documents.read")
  const history = usePermission("performance.history.read")
  const leave = usePermission("leave.administration.read")
  const scheduling = usePermission("scheduling.schedules.read")
  const query = useQuery({ queryKey: ["performance", company, "evaluations", evaluation, "sources"], enabled: manage,
    queryFn: ({ signal }) => api.sources(company, evaluation, signal) })
  return <section className="space-y-3" aria-label="Authorized source records">
    <div className="flex flex-wrap gap-3">
      {profile && <Link className="text-sm underline" to={"/organization/employees/" + employee + (history ? "?tab=performance" : "")}>Employee 201</Link>}
      {profile && files && <Link className="text-sm underline" to={"/organization/employees/" + employee + "?tab=documents"}>Employee Files</Link>}
      {leave && <Link className="text-sm underline" to="/leave/administration">Leave administration</Link>}
      {scheduling && <Link className="text-sm underline" to="/scheduling/administration">Scheduling administration</Link>}
    </div>
    {query.error && <Alert variant="destructive">{query.error.message}</Alert>}
    {query.data && <SourceActions key={query.data.rowVersion} view={query.data} company={company} evaluation={evaluation} writable={writable} />}
  </section>
}

function SourceActions({ view, company, evaluation, writable }: { view: RelatedSources; company: string; evaluation: string; writable: boolean }) {
  const [caseId, setCase] = useState(view.caseId ?? "")
  const [reason, setReason] = useState("")
  const [kind, setKind] = useState<"case" | "separation" | null>(null)
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: (action: "case" | "separation") => api.sourceCommand(company, evaluation, action,
      action === "case" ? caseId || null : null, reason, view.rowVersion),
    onSuccess: async () => { setKind(null); setReason(""); await client.invalidateQueries({ queryKey: ["performance", company] }) },
  })
  const linkedCase = view.authorizedCases.find(x => x.id === view.caseId)
  return <div className="space-y-3">
    {linkedCase && <Link className="text-sm underline" to={"/employee-relations/cases?case=" + linkedCase.id}>Restricted case {linkedCase.name}</Link>}
    {view.separation && <p><Link className="underline" to={"/offboarding/employees?record=" + view.separation.id}>Offboarding record</Link>
      {" · " + view.separation.status + " · " + view.separation.effectiveDate}</p>}
    {writable && !kind && <div className="flex flex-wrap gap-2">
      {view.authorizedCases.length > 0 && <Button variant="outline" onClick={() => setKind("case")}>Link restricted case</Button>}
      {view.separation && <Button variant="outline" onClick={() => setKind("separation")}>Record separation disposition</Button>}
    </div>}
    {kind && <form className="space-y-3 rounded-lg border p-3" onSubmit={e => { e.preventDefault(); mutation.mutate(kind) }}>
      {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
      {kind === "case" && <FormField label="Authorized case">
        <SearchableSelect value={caseId} onValueChange={setCase}
        options={view.authorizedCases.map(x => ({ value: x.id, label: x.name }))} />
      </FormField>}
      <FormField label={kind === "case" ? "Reason for reference" : "Disposition and follow-up"}>
        <Input required maxLength={2000} value={reason} onChange={e => setReason(e.target.value)} />
      </FormField>
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={mutation.isPending}>Save</Button>
        <Button variant="outline" onClick={() => setKind(null)}>Back</Button></div>
    </form>}
  </div>
}
