import { FormField } from "@/components/ui/form-field"
import { useState, type FormEvent } from "react"
import { useMutation } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { onboardingApi as api, type OnboardingRecord, type RecordAction } from "./onboarding-api"

export default function CompletionActions({ company, record, changed }: {
  company: string
  record: OnboardingRecord
  changed: (record: OnboardingRecord) => Promise<void>
}) {
  const [action, setAction] = useState<RecordAction | null>(null)
  const [remarks, setRemarks] = useState("")
  const mutation = useMutation({ mutationFn: async () => {
    if (!action) return
    await changed(await api.transition(company, record.id, { action, remarks, rowVersion: record.rowVersion }))
    setAction(null)
    setRemarks("")
  } })
  const active = ["InProgress", "NotStarted"].includes(record.status)
  const choose = (next: RecordAction) => {
    mutation.reset()
    setRemarks("")
    setAction(next)
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    mutation.mutate()
  }
  return <section className="space-y-2 border-t pt-3">
    {record.completedAtUtc && <p className="text-sm">Completed {new Date(record.completedAtUtc).toLocaleString()}</p>}
    {action ? <form className="grid gap-2" onSubmit={submit}>
      {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
      <FormField label={action === "complete" ? "Completion remarks (optional)" : "Reason"}>
        <Input maxLength={2000} required={action !== "complete"} value={remarks} onChange={event => setRemarks(event.target.value)} />
      </FormField>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={mutation.isPending}>{action === "complete" ? "Confirm completion" : action === "reopen" ? "Confirm reopening" : "Confirm cancellation"}</Button>
        <Button size="sm" type="button" variant="outline" onClick={() => setAction(null)}>Back</Button>
      </div>
    </form> : <div className="flex flex-wrap gap-2">
      {active ? <>
        <Button size="sm" onClick={() => choose("complete")}>Complete onboarding</Button>
        <Button size="sm" variant="outline" onClick={() => choose("cancel")}>Cancel onboarding</Button>
      </> : <Button size="sm" variant="outline" onClick={() => choose("reopen")}>Reopen onboarding</Button>}
    </div>}
  </section>
}
