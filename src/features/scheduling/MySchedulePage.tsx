import { FormField } from "@/components/ui/form-field"
import { ErrorState } from "@/components/ui/error-state"
import { useState, type FormEvent } from "react"
import { useQuery } from "@tanstack/react-query"
import { DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { ScheduleDayRows } from "./ScheduleDayRows"
import { schedulesApi } from "./scheduling-api"
import { useSchedulingCompany } from "./use-scheduling-company"

function Schedule({ company }: { company: string }) {
  const [range, setRange] = useState<{ from: string; to: string }>()
  const schedule = useQuery({ queryKey: ["scheduling", company, "mine", range], retry: false, enabled: !!range,
    queryFn: ({ signal }) => schedulesApi.mine(company, range!.from, range!.to, signal) })
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setRange({ from: String(form.get("from")), to: String(form.get("to")) })
  }
  return <DirectorySurface title="Published schedule" toolbar={<form onSubmit={search} className="flex flex-wrap items-end gap-2">
    <FormField label="From"><Input name="from" type="date" required /></FormField>
    <FormField label="Through"><Input name="to" type="date" required /></FormField>
    <Button type="submit">View schedule</Button>
  </form>}>
    {schedule.error ? <ErrorState className="p-4" message={schedule.error.message} onRetry={() => void schedule.refetch()} />
      : schedule.data ? <ScheduleDayRows days={schedule.data} />
      : <p className="p-4" role="status">{range ? "Loading schedule…" : "Select a date range."}</p>}
  </DirectorySurface>
}

export default function MySchedulePage() {
  const { company, generation } = useSchedulingCompany()
  return <div className="space-y-6">
    <PageHeader title="My Schedule" description="View your published shifts, rest days, and gaps in schedule coverage." />
    {company ? <Schedule key={generation} company={company} /> : <Alert>Select a company to view your schedule.</Alert>}
  </div>
}
