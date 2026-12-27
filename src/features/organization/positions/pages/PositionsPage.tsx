import { useState } from "react"
import { BriefcaseBusiness, Building2 } from "lucide-react"
import { cn } from "@/lib/utils"
import DepartmentAssignmentsPanel from "@/features/organization/positions/components/DepartmentAssignmentsPanel"
import PositionsPanel from "@/features/organization/positions/components/PositionsPanel"

type PositionTab = "positions" | "assignments"

export default function PositionsPage() {
  const [tab, setTab] = useState<PositionTab>("positions")

  const tabClass = (active: boolean) => cn(
    "inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md px-2.5 py-1 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:shrink-0",
    active ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
  )

  return <div className="space-y-6">
    <div className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Position management">
      <button type="button" aria-pressed={tab === "positions"} onClick={() => setTab("positions")}
        className={tabClass(tab === "positions")}>
        <BriefcaseBusiness size={14} aria-hidden="true"/> Positions
      </button>
      <button type="button" aria-pressed={tab === "assignments"} onClick={() => setTab("assignments")}
        className={tabClass(tab === "assignments")}>
        <Building2 size={14} aria-hidden="true"/> Department assignments
      </button>
    </div>

    {tab === "positions" ? <PositionsPanel/> : <DepartmentAssignmentsPanel/>}
  </div>
}
