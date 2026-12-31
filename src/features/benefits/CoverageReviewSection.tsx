import { FormField } from "@/components/ui/form-field"
import { LoadingState } from "@/components/ui/loading-state"
import { EmptyState } from "@/components/ui/empty-state"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { benefitsApi as api, type BenefitEnrollment } from "./benefits-api"

type ReviewSelection = { employeeId: string; employeeName: string; enrollment?: BenefitEnrollment }

export function CoverageReviewSection({ company, enrollments, manage, openEnrollment, renew, renewablePlanIds }: {
  company: string
  enrollments: BenefitEnrollment[]
  manage: boolean
  openEnrollment: (enrollment: BenefitEnrollment) => void
  renew?: (enrollment: BenefitEnrollment) => void
  renewablePlanIds: string[]
}) {
  const [days, setDays] = useState(30)
  const [filter, setFilter] = useState("")
  const [selected, setSelected] = useState<ReviewSelection>()
  const query = useQuery({
    queryKey: ["benefits", company, "coverage-review", days],
    queryFn: ({ signal }) => api.coverageReview(company, days, signal),
  })
  const coverage = (query.data?.coverage ?? []).filter(row => !filter || row.reasons.includes(filter))
  return <>
    <DirectorySurface title="Coverage review" toolbar={<div className="flex flex-wrap gap-2">
      <Select aria-label="Review period" value={days} onChange={e => setDays(Number(e.target.value))}>
        <option value={0}>Due today</option><option value={30}>Next 30 days</option><option value={90}>Next 90 days</option>
      </Select>
      <Select aria-label="Coverage review reason" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">All review reasons</option>
        {["Coverage ended", "Coverage ending", "Renewal due", "New plan revision available",
          "Employment separation review", "Eligibility changed"].map(reason => <option key={reason}>{reason}</option>)}
      </Select>
    </div>}>
      {query.error && <Alert variant="destructive">{query.error.message}</Alert>}
      {query.isPending && <LoadingState rows={3}>Loading coverage reviews…</LoadingState>}
      {query.isSuccess && !coverage.length && <div className="p-4"><EmptyState title="No coverage matches this review window." /></div>}
      {!!coverage.length && <DirectoryRows label="Coverage review queue"
        rows={coverage.map(row => ({ ...row, id: row.enrollmentId }))} columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => row.employeeName },
          { key: "plan", label: "Plan", cell: row => row.planName },
          { key: "reasons", label: "Review reasons", cell: row => row.reasons.join(", ") },
          { key: "due", label: "Coverage ends or renews", cell: row => row.coverageEnd ?? row.renewalDue ?? "—" },
          { key: "pending", label: "Outstanding requests", cell: row => row.outstandingRequests },
          { key: "actions", label: "Actions", actions: true, cell: row => <Button variant="outline"
            onClick={() => setSelected({ employeeId: row.employeeId, employeeName: row.employeeName,
              enrollment: enrollments.find(item => item.id === row.enrollmentId) })}>Review coverage</Button> },
        ]} />}
    </DirectorySurface>
    {!!query.data?.enrollmentCandidates.length && <DirectorySurface title="Enrollment and statutory follow-up">
      <DirectoryRows label="Enrollment candidates" rows={query.data.enrollmentCandidates.map(row => ({ ...row, id: row.employeeId }))}
        columns={[
          { key: "employee", label: "Employee", primary: true, cell: row => row.employeeName },
          { key: "start", label: "Employment start", cell: row => row.employmentStart },
          { key: "plans", label: "Eligible plans awaiting enrollment", cell: row => row.eligiblePlans.join(", ") || "—" },
          { key: "verification", label: "Statutory verification", cell: row => row.statutoryVerificationDue ? "Review due" : "—" },
          { key: "actions", label: "Actions", actions: true, cell: row =>
            <Button variant="outline" onClick={() => setSelected(row)}>Review sources</Button> },
        ]} />
    </DirectorySurface>}
    {selected && <ReviewDialog key={selected.enrollment?.id ?? selected.employeeId} company={company}
      selected={selected} manage={manage} close={() => setSelected(undefined)}
      renew={renew && selected.enrollment && renewablePlanIds.includes(selected.enrollment.planId)
        ? value => { setSelected(undefined); renew(value) } : undefined}
      openEnrollment={value => { setSelected(undefined); openEnrollment(value) }} />}
  </>
}

function ReviewDialog({ company, selected, manage, close, openEnrollment, renew }: {
  company: string
  selected: ReviewSelection
  manage: boolean
  close: () => void
  openEnrollment: (enrollment: BenefitEnrollment) => void
  renew?: (enrollment: BenefitEnrollment) => void
}) {
  const client = useQueryClient()
  const [operationId] = useState(() => crypto.randomUUID())
  const enrollment = selected.enrollment
  const references = useQuery({
    queryKey: ["benefits", company, "lifecycle-references", selected.employeeId, enrollment?.id],
    queryFn: ({ signal }) => api.lifecycleReferences(company, selected.employeeId, enrollment?.id, signal),
  })
  const review = useMutation({
    mutationFn: (form: FormData) => api.recordCoverageReview(company, enrollment!.id, {
      operationId, rowVersion: enrollment!.rowVersion, reason: String(form.get("reason")),
      performanceResultId: String(form.get("performanceResult") || "") || null,
    }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["benefits", company, "enrollments"] })
    },
  })
  const performance = references.data?.filter(item => item.kind === "Performance") ?? []
  return <Dialog title={"Coverage review · " + selected.employeeName} size="lg" onClose={close}>
    <div className="space-y-4">
      {references.error && <Alert variant="destructive">{references.error.message}</Alert>}
      {references.isPending && <LoadingState className="p-0">Loading source records…</LoadingState>}
      {references.data?.length === 0 && <p>No related source records are available.</p>}
      {!!references.data?.length && <ul className="space-y-2 rounded-lg border border-border p-3">
        {references.data.map(item => <li className="text-sm" key={item.kind + item.id}>
          <strong>{item.kind}</strong> · {item.label}{item.effectiveDate && " · " + item.effectiveDate}
        </li>)}
      </ul>}
      {enrollment && <Button variant="outline" onClick={() => openEnrollment(enrollment)}>Open enrollment</Button>}
      {renew && enrollment?.coverageEndDate && <Button variant="outline" onClick={() => renew(enrollment)}>
        Start renewal enrollment
      </Button>}
      {manage && enrollment && <form className="space-y-3" onSubmit={event => {
        event.preventDefault()
        review.mutate(new FormData(event.currentTarget))
      }}>
        {review.error && <Alert variant="destructive">{review.error.message}</Alert>}
        {review.isSuccess && <p role="status">Review recorded in enrollment history.</p>}
        <fieldset className="space-y-3" disabled={review.isPending || review.isSuccess}>
          <FormField label="Review reason"><Input required maxLength={1000} name="reason" /></FormField>
          {!!performance.length && <FormField label="Finalized performance reference">
            <Select name="performanceResult"><option value="">No reference</option>
              {performance.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </Select>
          </FormField>}
          <Button type="submit">Record coverage review</Button>
        </fieldset>
      </form>}
    </div>
  </Dialog>
}
