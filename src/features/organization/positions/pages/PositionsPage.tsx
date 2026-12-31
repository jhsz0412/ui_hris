import { useState } from "react"
import { BriefcaseBusiness, Building2 } from "lucide-react"
import { SegmentedControl } from "@/components/ui/segmented-control"
import DepartmentAssignmentsPanel from "@/features/organization/positions/components/DepartmentAssignmentsPanel"
import PositionsPanel from "@/features/organization/positions/components/PositionsPanel"

type PositionTab = "positions" | "assignments"

export default function PositionsPage() {
  const [tab, setTab] = useState<PositionTab>("positions")

  return <div className="space-y-6">
    <SegmentedControl label="Position management" value={tab} onChange={setTab} options={[
      { value: "positions", label: <span className="flex items-center gap-1.5"><BriefcaseBusiness size={14} aria-hidden="true"/> Positions</span> },
      { value: "assignments", label: <span className="flex items-center gap-1.5"><Building2 size={14} aria-hidden="true"/> Department assignments</span> },
    ]} />

    {tab === "positions" ? <PositionsPanel/> : <DepartmentAssignmentsPanel/>}
  </div>
}
