import { useState } from "react"
import { ShieldCheck, Tags } from "lucide-react"
import { SegmentedControl } from "@/components/ui/segmented-control"
import EmploymentStatusesPanel from "@/features/organization/employment/components/EmploymentStatusesPanel"
import EmploymentTypesPanel from "@/features/organization/employment/components/EmploymentTypesPanel"

type EmploymentTab = "types" | "statuses"

export default function EmploymentClassificationsPage() {
  const [tab, setTab] = useState<EmploymentTab>("types")

  return <div className="space-y-6">
    <SegmentedControl label="Employment classifications" value={tab} onChange={setTab} options={[
      { value: "types", label: <span className="flex items-center gap-1.5"><Tags size={14} aria-hidden="true"/> Employment types</span> },
      { value: "statuses", label: <span className="flex items-center gap-1.5"><ShieldCheck size={14} aria-hidden="true"/> Employment statuses</span> },
    ]} />

    {tab === "types" ? <EmploymentTypesPanel/> : <EmploymentStatusesPanel/>}
  </div>
}
