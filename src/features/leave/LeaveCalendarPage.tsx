import { DialogActions } from "@/components/ui/dialog-actions"
import { LoadingState } from "@/components/ui/loading-state"
import { useId, useState, type FormEvent } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarRange, Pencil, Plus, Trash2 } from "lucide-react"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/ui/page-header"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useCompanies } from "@/features/organization/companies/company-api"
import { useCompanyGeneration, useCompanyIds, useWriteCompanyId } from "@/services/company-context"
import { HttpError } from "@/services/http"
import { leaveApi, type LeaveHoliday, type LeaveWorkweek } from "./leave-api"

const title = "Working Calendar"
const dayFields = [
  ["monday", "Monday"], ["tuesday", "Tuesday"], ["wednesday", "Wednesday"], ["thursday", "Thursday"],
  ["friday", "Friday"], ["saturday", "Saturday"], ["sunday", "Sunday"],
] as const
type DayKey = typeof dayFields[number][0]
type WeekDays = Record<DayKey, boolean>

function defaultWeek(workweek: LeaveWorkweek | null): WeekDays {
  if (workweek) {
    return {
      monday: workweek.monday, tuesday: workweek.tuesday, wednesday: workweek.wednesday,
      thursday: workweek.thursday, friday: workweek.friday, saturday: workweek.saturday, sunday: workweek.sunday,
    }
  }
  return { monday: true, tuesday: true, wednesday: true, thursday: true, friday: true, saturday: false, sunday: false }
}

export function WorkweekForm({ workweek, companyId, canManage, onSaved }: {
  workweek: LeaveWorkweek | null
  companyId: string
  canManage: boolean
  onSaved: (message: string) => void
}) {
  const prefix = useId()
  const [days, setDays] = useState<WeekDays>(() => defaultWeek(workweek))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    if (!Object.values(days).some(Boolean)) {
      return setError("A working calendar must include at least one working day.")
    }
    setBusy(true)
    try {
      await leaveApi.saveWorkweek({ ...days, rowVersion: workweek?.rowVersion }, companyId)
      onSaved("Working week saved.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the working week.")
    } finally {
      setBusy(false)
    }
  }

  return <form className="space-y-4" onSubmit={save}>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {dayFields.map(([key, label]) => <label key={key}
        className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
        <Checkbox id={prefix + key} checked={days[key]} disabled={!canManage || busy}
          onChange={event => setDays(current => ({ ...current, [key]: event.target.checked }))} />
        <span>{label}</span>
      </label>)}
    </div>
    {error && <Alert variant="destructive">{error}</Alert>}
    {canManage && <div className="flex justify-end">
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save working week"}</Button>
    </div>}
  </form>
}

export function HolidayFormDialog({ holiday, companyId, onClose, onSaved }: {
  holiday?: LeaveHoliday
  companyId: string
  onClose: () => void
  onSaved: (holiday: LeaveHoliday) => void
}) {
  const prefix = useId()
  const [date, setDate] = useState(holiday?.date ?? "")
  const [name, setName] = useState(holiday?.name ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setBusy(true)
    try {
      const payload = { date, name, rowVersion: holiday?.rowVersion }
      onSaved(holiday
        ? await leaveApi.updateHoliday(holiday.id, payload, companyId)
        : await leaveApi.addHoliday(payload, companyId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the holiday.")
    } finally {
      setBusy(false)
    }
  }

  return <Dialog title={holiday ? "Edit holiday" : "Add holiday"} onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={save}>
      <FormField label="Holiday date" htmlFor={prefix + "date"} required>
        <Input id={prefix + "date"} type="date" value={date} required disabled={busy}
          onChange={event => setDate(event.target.value)} />
      </FormField>
      <FormField label="Holiday name" htmlFor={prefix + "name"} required>
        <Input id={prefix + "name"} value={name} maxLength={100} required disabled={busy}
          onChange={event => setName(event.target.value)} />
      </FormField>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : holiday ? "Save holiday" : "Add holiday"}</Button>
      </DialogActions>
    </form>
  </Dialog>
}

export function DeleteHolidayDialog({ holiday, companyId, onClose, onDeleted }: {
  holiday: LeaveHoliday
  companyId: string
  onClose: () => void
  onDeleted: (message: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function remove() {
    setBusy(true)
    setError("")
    try {
      await leaveApi.deleteHoliday(holiday.id, holiday.rowVersion, companyId)
      onDeleted(`Holiday "${holiday.name}" deleted.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete the holiday.")
      setBusy(false)
    }
  }

  return <Dialog title="Delete holiday" size="sm" onClose={() => { if (!busy) onClose() }}>
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Delete <span className="font-medium text-foreground">{holiday.name}</span> on {holiday.date}?
      </p>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="button" variant="destructive" disabled={busy} onClick={() => void remove()}>
          {busy ? "Deleting…" : "Delete holiday"}
        </Button>
      </DialogActions>
    </div>
  </Dialog>
}

function CompanyLeaveCalendar({ companyId }: { companyId: string }) {
  const [notify, setNotify] = useState("")
  const [actionError, setActionError] = useState("")
  const [form, setForm] = useState<{ holiday?: LeaveHoliday } | null>(null)
  const [pendingDelete, setPendingDelete] = useState<LeaveHoliday | null>(null)
  const canManage = usePermission("leave.calendar.manage")
  const client = useQueryClient()
  const companyName = useCompanies().data?.find(company => company.id === companyId)?.displayName
  const key = ["leave", companyId, "calendar"]
  const calendar = useQuery({ queryKey: key, queryFn: ({ signal }) => leaveApi.calendar(signal, companyId), retry: false })
  const data = calendar.data
  const holidays = data?.holidays ?? []
  const reload = () => { void client.invalidateQueries({ queryKey: ["leave", companyId] }) }
  const flash = (message: string) => { setActionError(""); setNotify(message); reload() }

  return <div className="space-y-6">
    <PageHeader title={title} description={companyName
      ? "Define the working week and holidays used to calculate leave for " + companyName + "."
      : "Define the working week and holidays used to calculate leave."} />
    {notify && <Alert variant="success" role="status">{notify}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}
    {calendar.isPending ? <LoadingState className="p-0">Loading working calendar…</LoadingState>
      : calendar.error ? <Alert variant="destructive">
        {calendar.error instanceof HttpError && calendar.error.status === 403
          ? "You do not have working calendar access in this company." : calendar.error.message}
      </Alert>
        : data && <>
          <section aria-label="Working week" className="space-y-3 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Working week</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Company time zone {data.timeZoneId} · Local date {data.localToday}
                </p>
              </div>
            </div>
            {!data.workweek && <Alert>
              Working calendar coverage is missing for this company. Leave previews and requests are blocked until a working week is saved.
            </Alert>}
            <WorkweekForm key={data.workweek?.rowVersion ?? "new"} workweek={data.workweek} companyId={companyId}
              canManage={canManage} onSaved={flash} />
          </section>
          <DirectorySurface title="Holidays" summary={`${holidays.length} holidays`}
            toolbar={canManage && <Button type="button" onClick={() => { setNotify(""); setActionError(""); setForm({}) }}>
              <Plus aria-hidden="true" /> Add holiday
            </Button>}>
            {holidays.length ? <DirectoryRows label="Holidays" rows={holidays} columns={[
              { key: "date", label: "Date", width: "10rem", cell: holiday => holiday.date },
              { key: "name", label: "Holiday", primary: true, cell: holiday => holiday.name },
              { key: "actions", label: "Actions", actions: true, width: "5rem", cell: holiday =>
                <DirectoryActions label={holiday.name}
                  actions={canManage ? [
                    { label: "Edit holiday", ariaLabel: "Edit " + holiday.name, icon: <Pencil />,
                      onClick: () => { setNotify(""); setActionError(""); setForm({ holiday }) } },
                    { label: "Delete holiday", ariaLabel: "Delete " + holiday.name, icon: <Trash2 />, destructive: true,
                      onClick: () => { setNotify(""); setActionError(""); setPendingDelete(holiday) } },
                  ] : []} /> },
            ]} /> : <EmptyState icon={<CalendarRange />} title="No holidays"
              description="Add company holidays so leave calculations skip them." />}
          </DirectorySurface>
        </>}
    {form && <HolidayFormDialog key={form.holiday?.id ?? "new"} holiday={form.holiday} companyId={companyId}
      onClose={() => setForm(null)} onSaved={saved => {
        setForm(null)
        flash(`Holiday "${saved.name}" saved.`)
      }} />}
    {pendingDelete && <DeleteHolidayDialog holiday={pendingDelete} companyId={companyId}
      onClose={() => setPendingDelete(null)} onDeleted={message => {
        setPendingDelete(null)
        flash(message)
      }} />}
  </div>
}

export default function LeaveCalendarPage() {
  const companies = useCompanyIds()
  const writeCompany = useWriteCompanyId()
  const generation = useCompanyGeneration()
  const companyId = companies.length === 1 ? companies[0] : writeCompany
  if (companyId && companies.includes(companyId)) return <CompanyLeaveCalendar key={generation} companyId={companyId} />
  return <div className="space-y-6">
    <PageHeader title={title} />
    <Alert>Select a company in the company selector to view or manage its working calendar.</Alert>
  </div>
}
