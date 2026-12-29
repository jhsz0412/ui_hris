import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { PageHeader } from "@/components/ui/page-header"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { GoalsPanel } from "./GoalsPanel"
import { SelfAssessmentPanel } from "./SelfAssessmentPanel"
import { ReleasedResultsPanel } from "./FinalReviewPanel"
import { ImprovementPlans } from "./ImprovementPlansPage"
import { goalsApi as api, type OwnAssignment } from "./goals-api"

export default function MyPerformancePage() {
  const ids = useCompanyIds()
  const company = ids.length === 1 ? ids[0] : undefined
  const generation = useCompanyGeneration()
  const writable = useWriteCompanyId()
  const [section, setSection] = useState<"evaluations" | "plans">("evaluations")
  return <div className="space-y-5">
    <PageHeader title="My Performance" />
    {company ? <>
      <div className="flex flex-wrap gap-2" aria-label="My Performance sections">
        <Button variant={section === "evaluations" ? "default" : "outline"} aria-pressed={section === "evaluations"}
          onClick={() => setSection("evaluations")}>My evaluations</Button>
        <Button variant={section === "plans" ? "default" : "outline"} aria-pressed={section === "plans"}
          onClick={() => setSection("plans")}>My improvement plans</Button>
      </div>
      {section === "evaluations" ? <MyAssignments key={company + ":" + generation} company={company} writable={company === writable} />
        : <ImprovementPlans key={company + ":" + generation} company={company} self writable={company === writable} />}
    </>
      : <Alert>Select one company to view your assigned evaluations.</Alert>}
  </div>
}

function MyAssignments({ company, writable }: { company: string; writable: boolean }) {
  const [selected, setSelected] = useState<OwnAssignment | null>(null)
  const assignments = useQuery({ queryKey: ["performance", company, "mine"],
    queryFn: ({ signal }) => api.mine(company, signal) })
  return <>
    <DirectorySurface title="My evaluations">
      {assignments.error ? <Alert variant="destructive">{assignments.error.message}</Alert>
        : assignments.isPending ? <p role="status" className="p-4">Loading your evaluations…</p>
        : assignments.data.length ? <DirectoryRows label="My evaluations" rows={assignments.data} columns={[
          { key: "period", label: "Evaluation period", primary: true, cell: row => row.periodName },
          { key: "status", label: "Status", cell: row => ["", "Assigned", "Cancelled", "Supervisor review", "Final review",
            "Under approval", "Finalized", "Released", "Acknowledged", "Completed"][row.status] },
          { key: "actions", label: "Actions", actions: true, cell: row =>
            <Button variant="outline" onClick={() => setSelected(row)}>Open evaluation</Button> },
        ]} /> : <p className="p-4">No evaluations are assigned to your company employment.</p>}
    </DirectorySurface>
    {selected && <Dialog title={selected.periodName} size="xl" onClose={() => setSelected(null)}>
      <OwnEvaluation key={selected.id} company={company} evaluation={selected.id} writable={writable} />
    </Dialog>}
  </>
}

function OwnEvaluation({ company, evaluation, writable }: { company: string; evaluation: string; writable: boolean }) {
  const [tab, setTab] = useState<"assessment" | "goals" | "results">("assessment")
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2" aria-label="My evaluation sections">
      <Button variant={tab === "assessment" ? "default" : "outline"} aria-pressed={tab === "assessment"}
        onClick={() => setTab("assessment")}>Self-assessment</Button>
      <Button variant={tab === "goals" ? "default" : "outline"} aria-pressed={tab === "goals"}
        onClick={() => setTab("goals")}>Goals and KPIs</Button>
      <Button variant={tab === "results" ? "default" : "outline"} aria-pressed={tab === "results"}
        onClick={() => setTab("results")}>Released results</Button>
    </div>
    {tab === "assessment" ? <SelfAssessmentPanel company={company} evaluation={evaluation} writable={writable} />
      : tab === "goals" ? <GoalsPanel company={company} evaluation={evaluation} self writable={writable} />
      : <ReleasedResultsPanel company={company} evaluation={evaluation} writable={writable} />}
  </div>
}
