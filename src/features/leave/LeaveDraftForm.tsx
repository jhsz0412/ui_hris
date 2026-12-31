import { DialogActions } from "@/components/ui/dialog-actions"
import { Textarea } from "@/components/ui/textarea"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useId, useState, type FormEvent } from "react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import type { CtoAccount } from "@/features/timekeeping/attendance-applications-api"
import { LeaveCoveredTimes } from "./LeaveCoveredTimes"
import { applicationsApi, dayPortionLabel, type ApplicationDetails, type ApplicationOptions,
  type DayPortion, type DraftInput, type Preview } from "./leave-application-api"

export default function LeaveDraftForm({ company, options, existing, copyFrom, cto, ctoAccounts, onClose, onSaved }: {
  company: string; options: ApplicationOptions; existing?: ApplicationDetails; onClose: () => void
  copyFrom?: ApplicationDetails; onSaved: (draft: ApplicationDetails) => void
  cto?: { typeId: string; periodId: string }; ctoAccounts?: CtoAccount[]
}) {
  const id = useId()
  const app = existing?.application
  const template = app ?? copyFrom?.application
  const source = existing ?? copyFrom
  const ctoOnly = !!(cto || source?.ctoOnly)
  const [employee, setEmployee] = useState(template?.employeeId ?? options.employeeId ?? "")
  const [type, setType] = useState(template?.leaveTypeId ?? cto?.typeId ?? "")
  const [start, setStart] = useState(template?.startDate ?? options.localToday)
  const [end, setEnd] = useState(template?.endDate ?? options.localToday)
  const [reason, setReason] = useState(source?.reason ?? "")
  const [selected, setSelected] = useState<DraftInput["days"]>(source?.hasExplicitDays ? source.days : null)
  const [preview, setPreview] = useState<Preview>()
  const [shownDays, setShownDays] = useState(source?.days ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const policy = options.leaveTypes.find(item => item.id === type)
  const ctoBalance = ctoOnly ? ctoAccounts?.find(item => item.leaveTypeId === type &&
    (item.periodId === (preview?.periodId ?? cto?.periodId ?? existing?.periodId) || (item.from <= start && end <= item.to))) : undefined
  const ctoHours = (days: number) => ctoBalance?.minutesPerDay ? Math.round(days * ctoBalance.minutesPerDay * 100 / 60) / 100 : null
  const allowedPortions: DayPortion[] = []
  if (policy?.allowFullDay !== false) allowedPortions.push(1)
  if (policy?.allowHalfDay !== false) allowedPortions.push(3, 4)
  if (policy?.allowHourly) allowedPortions.push(5)
  const incompleteHours = selected?.some(day => day.portion === 5 && (!day.startsAtLocal || !day.endsAtLocal))

  function resetDays() { setSelected(null); setPreview(undefined); setShownDays([]) }
  function choosePortion(date: string, portion: DayPortion) {
    setSelected((selected ?? shownDays).map(day => day.date === date ? { date, portion } : day))
    setPreview(undefined)
  }
  function setHour(date: string, field: "startsAtLocal" | "endsAtLocal", value: string) {
    setSelected((selected ?? shownDays).map(day => day.date === date ? { ...day, [field]: value || null } : day))
    setPreview(undefined)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void calculateOrSave(true)
  }

  async function calculateOrSave(save: boolean) {
    const payload: DraftInput = {
      employeeId: employee || null, leaveTypeId: type, startDate: start, endDate: end, reason,
      days: selected?.map(({ date, portion, startsAtLocal, endsAtLocal }) => portion === 5
        ? { date, portion, startsAtLocal, endsAtLocal } : { date, portion }) ?? null,
      rowVersion: existing?.rowVersion, applicationId: app?.id,
      ...(ctoOnly ? { ctoOnly } : {}),
      ...(!save && !selected && policy?.allowFullDay === false ? { selectionGuide: true } : {}),
    }
    setError("")
    setBusy(true)
    try {
      if (save) onSaved(copyFrom ? await applicationsApi.copy(company, copyFrom.application.id, payload)
        : await applicationsApi.save(company, payload, app?.id))
      else {
        const result = await applicationsApi.preview(company, payload)
        setPreview(result)
        setShownDays(result.days)
        if (result.selectionGuide)
          setSelected(result.days.map(day => ({ date: day.date, portion: allowedPortions[0] ?? 5 })))
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to prepare this draft.") }
    finally { setBusy(false) }
  }

  return <Dialog title={copyFrom ? "Copy to new draft" : existing ? "Edit leave draft" : ctoOnly ? "New CTO draft" : "New leave draft"} size="lg" onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={submit}>
      {error && <Alert variant="destructive">{error}</Alert>}
      <fieldset disabled={busy} className="space-y-4">
        {!template && !ctoOnly && options.employees.length > 0 && <FormField label="Applicant" htmlFor={id + "employee"} required>
          <SearchableSelect id={id + "employee"} value={employee} required
            onValueChange={nextValue => { setEmployee(nextValue); resetDays() }} placeholder="Select applicant"
            options={options.employees.map(item => ({ value: item.id, label: `${item.name} · ${item.employeeNumber}` }))} />
        </FormField>}
        <FormField label="Leave type" htmlFor={id + "type"} required>
          <SearchableSelect id={id + "type"} required disabled={ctoOnly} value={type} onValueChange={nextValue => { setType(nextValue); resetDays() }}
            placeholder="Select leave type"
            options={options.leaveTypes.map(item => ({ value: item.id, label: item.name }))} />
        </FormField>
        {ctoBalance?.availableHours != null && <p className="text-sm">
          {ctoBalance.totalHours} total CTO hours · {ctoBalance.reservedHours} reserved · {ctoBalance.availableHours} available
        </p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Start date" htmlFor={id + "start"} required>
            <Input id={id + "start"} required type="date" value={start} min={options.localToday}
              onChange={event => { setStart(event.target.value); if (end < event.target.value) setEnd(event.target.value); resetDays() }} />
          </FormField>
          <FormField label="End date" htmlFor={id + "end"} required>
            <Input id={id + "end"} required type="date" value={end} min={start}
              onChange={event => { setEnd(event.target.value); resetDays() }} />
          </FormField>
        </div>
        <FormField label="Reason" htmlFor={id + "reason"} required>
          <Textarea id={id + "reason"}
            required maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} />
        </FormField>
        {policy?.requiresAttachment &&
          <Alert>This leave type requires an attachment before submission. Add it after saving the draft.</Alert>}
        {shownDays.length > 0 ? <section aria-label="Daily calculation" className="space-y-2">
          {preview && !preview.selectionGuide && <div className="space-y-1 text-sm">
            <p className="font-medium">{preview.totalDays} {preview.totalDays === 1 ? "day" : "days"} in {preview.periodName}</p>
            {preview.availableDays != null && <p>{preview.availableDays} days available for these dates</p>}
            {ctoOnly && ctoHours(preview.totalDays) != null && <p>
              {ctoHours(preview.totalDays)} CTO hours requested
              {preview.availableDays != null && ` · ${ctoHours(Math.max(0, preview.availableDays - preview.totalDays))} hours remaining after application`}
            </p>}
            {preview.availableDays != null && preview.availableDays < preview.totalDays &&
              <Alert variant="destructive">The available balance is insufficient to submit these dates.</Alert>}
          </div>}
          {shownDays.map(day => {
            const selection = selected?.find(item => item.date === day.date) ?? day
            return <div key={day.date} className="space-y-2"><FormField label={day.date}>
              <Select value={selection.portion}
              onChange={event => choosePortion(day.date, Number(event.target.value) as DayPortion)}>
              {allowedPortions.map(value => <option value={value} key={value}>{dayPortionLabel[value]}</option>)}
            </Select>
            </FormField>
            {selection.portion === 5 && <div className="grid gap-2 sm:grid-cols-2">
              <FormField label="Hourly start">
                <Input required type="datetime-local"
                value={selection.startsAtLocal?.slice(0, 16) ?? ""}
                onChange={event => setHour(day.date, "startsAtLocal", event.target.value)} />
              </FormField>
              <FormField label="Hourly end">
                <Input required type="datetime-local"
                value={selection.endsAtLocal?.slice(0, 16) ?? ""}
                onChange={event => setHour(day.date, "endsAtLocal", event.target.value)} />
              </FormField>
            </div>}
            {selection.portion === day.portion && selection.startsAtLocal === day.startsAtLocal &&
              selection.endsAtLocal === day.endsAtLocal && <LeaveCoveredTimes day={day} />}
            </div>
          })}
        </section> : <p className="text-sm text-muted-foreground">Calculate the working days to select a full shift or half of its working time.</p>}
      </fieldset>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="button" variant="outline" disabled={busy || !type || !start || !end || incompleteHours}
          onClick={() => { void calculateOrSave(false) }}>Calculate</Button>
        <Button type="submit" disabled={busy || incompleteHours || (policy?.allowFullDay === false && !selected)}>Save draft</Button>
      </DialogActions>
    </form>
  </Dialog>
}
