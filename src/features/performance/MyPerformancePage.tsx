import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { SegmentedControl } from "@/components/ui/segmented-control"
import { EmptyState } from "@/components/ui/empty-state"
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
  return <div className="space-y-6">
    <PageHeader title="My Performance" />
    {company ? <>
      <SegmentedControl label="My Performance sections" value={section} onChange={setSection} options={[
        { value: "evaluations", label: "My evaluations" },
        { value: "plans", label: "My improvement plans" },
      ]} />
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
      {assignments.error ? <ErrorState className="p-4" message={assignments.error.message} onRetry={() => void assignments.refetch()} />
        : assignments.isPending ? <LoadingState rows={3}>Loading your evaluations…</LoadingState>
        : assignments.data.length ? <DirectoryRows label="My evaluations" rows={assignments.data} columns={[
          { key: "period", label: "Evaluation period", primary: true, cell: row => row.periodName },
          { key: "status", label: "Status", cell: row => ["", "Assigned", "Cancelled", "Supervisor review", "Final review",
            "Under approval", "Finalized", "Released", "Acknowledged", "Completed"][row.status] },
          { key: "actions", label: "Actions", actions: true, cell: row =>
            <Button variant="outline" onClick={() => setSelected(row)}>Open evaluation</Button> },
        ]} /> : <div className="p-4"><EmptyState title="No evaluations are assigned to your company employment." /></div>}
    </DirectorySurface>
    {selected && <Dialog title={selected.periodName} size="xl" onClose={() => setSelected(null)}>
      <OwnEvaluation key={selected.id} company={company} evaluation={selected.id} writable={writable} />
    </Dialog>}
  </>
}

function OwnEvaluation({ company, evaluation, writable }: { company: string; evaluation: string; writable: boolean }) {
  const [tab, setTab] = useState<"assessment" | "goals" | "results">("assessment")
  return <div className="space-y-4">
    <SegmentedControl label="My evaluation sections" value={tab} onChange={setTab} options={[
      { value: "assessment", label: "Self-assessment" },
      { value: "goals", label: "Goals and KPIs" },
      { value: "results", label: "Released results" },
    ]} />
    {tab === "assessment" ? <SelfAssessmentPanel company={company} evaluation={evaluation} writable={writable} />
      : tab === "goals" ? <GoalsPanel company={company} evaluation={evaluation} self writable={writable} />
      : <ReleasedResultsPanel company={company} evaluation={evaluation} writable={writable} />}
  </div>
}
