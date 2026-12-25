import { useState } from "react"
import { ShieldCheck, Tags } from "lucide-react"
import { cn } from "@/lib/utils"
import EmploymentStatusesPanel from "@/features/organization/employment/components/EmploymentStatusesPanel"
import EmploymentTypesPanel from "@/features/organization/employment/components/EmploymentTypesPanel"

type EmploymentTab = "types" | "statuses"

export default function EmploymentClassificationsPage() {
  const [tab, setTab] = useState<EmploymentTab>("types")

  const tabClass = (active: boolean) => cn(
    "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
    active ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
  )

  return <div className="space-y-6">
    <div className="inline-flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Employment classifications">
      <button type="button" aria-pressed={tab === "types"} onClick={() => setTab("types")}
        className={tabClass(tab === "types")}>
        <Tags size={14} aria-hidden="true"/> Employment types
      </button>
      <button type="button" aria-pressed={tab === "statuses"} onClick={() => setTab("statuses")}
        className={tabClass(tab === "statuses")}>
        <ShieldCheck size={14} aria-hidden="true"/> Employment statuses
      </button>
    </div>

    {tab === "types" ? <EmploymentTypesPanel/> : <EmploymentStatusesPanel/>}
  </div>
}
