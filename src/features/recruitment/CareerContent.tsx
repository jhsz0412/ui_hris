import { SearchInput } from "@/components/ui/search-input"
import { Select } from "@/components/ui/select"
import { arrangementName, type CareerOpening } from "./careers-api"
import { workArrangements } from "./vacancy-api"

export function JobFilters({ search, arrangement, setSearch, setArrangement }: {
  search: string; arrangement: string; setSearch: (value: string) => void; setArrangement: (value: string) => void
}) {
  return <div className="grid gap-3 sm:grid-cols-2"><SearchInput label="Search jobs" value={search} onChange={setSearch} />
    <Select aria-label="Work arrangement" value={arrangement} onChange={event => setArrangement(event.target.value)}>
      <option value="">All work arrangements</option>
      {Object.entries(workArrangements).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
    </Select></div>
}

export function JobContent({ opening }: { opening: CareerOpening }) {
  return <div className="space-y-4 text-sm">
    <p className="text-muted-foreground">{[opening.job.company, opening.labels.department, opening.labels.employmentType,
      arrangementName(opening.job.workArrangement), opening.labels.location].filter(Boolean).join(" · ")}</p>
    <p className="whitespace-pre-wrap">{opening.job.summary}</p>
    {([ ["Responsibilities", opening.responsibilities], ["Qualifications", opening.qualifications], ["Skills", opening.skills],
      ["Experience", opening.experience], ["Education", opening.education] ] as const).map(([heading, value]) => value && <section key={heading}>
      <h2 className="text-base font-medium">{heading}</h2><p className="whitespace-pre-wrap">{value}</p>
    </section>)}
    {opening.compensation && <p>Compensation: {opening.compensation.currency} {opening.compensation.minimum.toLocaleString()} to {opening.compensation.maximum.toLocaleString()}</p>}
    <p>Applications close {opening.job.closesOn}</p>
  </div>
}
