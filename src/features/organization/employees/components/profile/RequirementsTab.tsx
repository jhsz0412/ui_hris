import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { EmployeeCompleteness } from "@/features/organization/employees/schemas/employee-schema"

export default function RequirementsTab({
  completeness,
  isPending,
  error,
  onRetry,
  onOpenDocuments,
}: {
  completeness?: EmployeeCompleteness
  isPending: boolean
  error?: string
  onRetry: () => void
  onOpenDocuments: () => void
}) {
  const documents = completeness?.sections.find(section => section.key === "documents")
  return <section className="space-y-4" aria-label="Document requirements">
    <div>
      <h2 className="text-sm font-semibold">Document requirements</h2>
      <p className="text-xs text-muted-foreground">
        Derived from the existing company document types and employee file records.
      </p>
    </div>
    {isPending ? <p role="status">Loading document requirements…</p>
      : error ? <div className="space-y-2">
        <Alert variant="destructive">{error}</Alert>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>Retry</Button>
      </div>
        : documents ? <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-medium">{documents.label}</h3>
              <p className="text-sm text-muted-foreground">
                {documents.isComplete ? "All currently configured required documents are present." : "Some configured documents are missing."}
              </p>
            </div>
            <Badge variant={documents.isComplete ? "success" : "warning"}>
              {documents.isComplete ? "Complete" : "Incomplete"}
            </Badge>
          </div>
          {documents.missingItems.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">
            {documents.missingItems.map(item => <li key={item}>{item}</li>)}
          </ul>}
          <Button type="button" variant="outline" size="sm" onClick={onOpenDocuments}>Open employee documents</Button>
        </div> : <Alert>No document requirement information is available for this employee.</Alert>}
  </section>
}
