import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useEmployeeCompleteness } from "@/features/organization/employees/hooks/use-employees"
import type { Employee } from "@/features/organization/employees/schemas/employee-schema"
import { formatLongDate, valueOrDash, type ProfileTab } from "./profile-utils"

const sectionTabMap: Record<string, ProfileTab> = {
  personal: "personal",
  employment: "employment",
  documents: "documents",
}

export default function OverviewTab({
  employee,
  canReadPrivate,
  canReadDocuments,
  onNavigateTab,
}: {
  employee: Employee
  canReadPrivate: boolean
  canReadDocuments: boolean
  onNavigateTab: (tab: ProfileTab) => void
}) {
  const completenessQuery = useEmployeeCompleteness(employee.id)
  const completeness = completenessQuery.data
  const requirements = completeness?.documentRequirements ?? []
  const documentMetrics = [
    {
      label: "Needs action",
      count: requirements.filter(item =>
        ["Missing", "GracePeriod", "Overdue", "Rejected", "NeedsCorrection"].includes(item.status)).length,
      variant: "warning" as const,
    },
    {
      label: "Pending verification",
      count: requirements.filter(item => item.status === "PendingVerification").length,
      variant: "muted" as const,
    },
    {
      label: "Expiring",
      count: requirements.filter(item => item.status === "Expiring").length,
      variant: "warning" as const,
    },
    {
      label: "Expired",
      count: requirements.filter(item => item.status === "Expired").length,
      variant: "destructive" as const,
    },
  ]

  return <div className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <Card className="p-4">
        <p className="text-xs font-medium text-muted-foreground">Employment type</p>
        <p className="mt-1 text-base font-semibold text-foreground">
          {valueOrDash(employee.employmentTypeName)}
        </p>
      </Card>
      <Card className="p-4">
        <p className="text-xs font-medium text-muted-foreground">Date hired</p>
        <p className="mt-1 text-base font-semibold text-foreground">
          {formatLongDate(employee.originalHireDate)}
        </p>
      </Card>
      <Card className="p-4 sm:col-span-2">
        <p className="text-xs font-medium text-muted-foreground">Biometrics ID</p>
        <p className="mt-1 font-mono text-base font-semibold text-foreground">
          {valueOrDash(employee.biometricsId)}
        </p>
      </Card>
    </div>

    <Card className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">201 Records completeness</h2>
        {completeness && (
          <span className="text-sm font-semibold tabular-nums text-foreground">
            {completeness.percentage}%
          </span>
        )}
      </div>

      {completenessQuery.isPending ? (
        <div className="space-y-2" role="status" aria-label="Loading completeness">
          <Skeleton className="h-2.5 w-full rounded-full"/>
          <Skeleton className="h-4 w-56"/>
        </div>
      ) : completenessQuery.isError ? (
        <div className="space-y-2">
          <Alert variant="destructive">{completenessQuery.error.message}</Alert>
          <Button type="button" variant="outline" size="sm"
            onClick={() => completenessQuery.refetch()}
            disabled={completenessQuery.isFetching}>
            Retry
          </Button>
        </div>
      ) : completeness ? (
        <>
          <div
            role="progressbar"
            aria-label="201 Records completeness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completeness.percentage}
            className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${completeness.percentage}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Based on applicable required information
          </p>
        </>
      ) : null}
    </Card>

    {canReadDocuments && completeness?.documentsAccess && (
      <Card role="region" aria-label="Document compliance summary" className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Document compliance</h2>
            <p className="text-xs text-muted-foreground">Summary of configured employee document requirements.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => onNavigateTab("requirements")}>
            Review requirements
          </Button>
        </div>
        {requirements.length === 0 ? (
          <p className="text-sm text-muted-foreground">No configured document requirements.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {documentMetrics.map(metric => (
              <div key={metric.label} className="flex items-center justify-between gap-2 rounded-md border border-border p-3">
                <span className="text-sm text-muted-foreground">{metric.label}</span>
                <Badge variant={metric.variant}>{metric.count}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    )}

    <Card className="space-y-3 p-4">
      <h2 className="text-sm font-semibold text-foreground">Personnel information</h2>

      {completenessQuery.isPending ? (
        <div className="space-y-2" role="status">
          <Skeleton className="h-8 w-full"/>
          <Skeleton className="h-8 w-full"/>
          <Skeleton className="h-8 w-full"/>
        </div>
      ) : completeness ? (
        <ul className="divide-y divide-border">
          {completeness.sections.map(section => {
            const targetTab = sectionTabMap[section.key]
            const canOpenTab = targetTab === "employment"
              ? true
              : targetTab === "documents"
                ? canReadDocuments
                : canReadPrivate
            return (
              <li key={section.key} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-1 last:pb-1">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2.5">
                    {section.isComplete ? (
                      <CheckCircle2 size={16} aria-hidden="true" className="shrink-0 text-success"/>
                    ) : (
                      <AlertCircle size={16} aria-hidden="true" className="shrink-0 text-warning"/>
                    )}
                    <span className="text-sm font-medium text-foreground">{section.label}</span>
                  </div>
                  {!section.isComplete && section.missingItems.length > 0 && (
                    <p className="pl-6 text-xs text-muted-foreground">
                      Missing: {section.missingItems.join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium ${
                    section.isComplete ? "text-success-subtle-foreground" : "text-warning-subtle-foreground"
                  }`}>
                    {section.isComplete ? "Complete" : "Incomplete"}
                  </span>
                  {targetTab && canOpenTab && (
                    <Button type="button" variant="ghost" size="icon-xs"
                      aria-label={`Go to ${section.label}`}
                      onClick={() => onNavigateTab(targetTab)}>
                      <ArrowRight size={14} aria-hidden="true"/>
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}

      {!canReadPrivate && (
        <Alert variant="info" role="status">
          Private 201 sections (Personal, Family, Qualifications and Documents) require employees.private.
        </Alert>
      )}
    </Card>
  </div>
}
