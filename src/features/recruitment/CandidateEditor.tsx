import { DialogActions } from "@/components/ui/dialog-actions"
import { useId, useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Alert } from "@/components/ui/alert"
import Dialog from "@/components/ui/dialog"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { RecruitmentChoice } from "./RecruitmentListControls"
import type { Background, Candidate, CandidateInput, CandidateOptions, CandidateProfile } from "./candidate-api"

const blankBackground: Background = { education: [], employment: [], skills: [], certifications: [] }

export default function CandidateEditor({ item, options, onClose, onSave }: {
  item?: Candidate; options: CandidateOptions; onClose: () => void; onSave: (input: CandidateInput) => Promise<void>
}) {
  const field = useId()
  const [key] = useState(() => crypto.randomUUID())
  const [employeeId, setEmployee] = useState(item?.employeeId ?? "")
  const [profile, setProfile] = useState<CandidateProfile>(item?.profile ?? {
    firstName: null, lastName: null, email: null, phone: null, address: null, sourceId: null, background: blankBackground,
  })
  const [skills, setSkills] = useState(item?.profile.background.skills?.join(", ") ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  function set<K extends keyof CandidateProfile>(property: K, value: CandidateProfile[K]) {
    setProfile(current => ({ ...current, [property]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError("")
    setBusy(true)
    try { await onSave({ creationKey: key, employeeId: employeeId || null, rowVersion: item?.summary.rowVersion,
      profile: { ...profile, background: { ...profile.background, skills: skills.split(",").map(x => x.trim()).filter(Boolean) } } }) }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save the candidate.") }
    finally { setBusy(false) }
  }

  return <Dialog title={item ? "Edit candidate" : "Register candidate"} size="lg" onClose={() => { if (!busy) onClose() }}>
    <form className="space-y-4" onSubmit={submit}>
      <fieldset disabled={busy} className="space-y-4">
        {!item && <RecruitmentChoice id={`${field}-employee`} label="Existing employee" optional options={options.employees.map(x => ({ id: x.id, name: `${x.employeeNumber} · ${x.name}` }))}
          value={employeeId} change={setEmployee} />}
        {employeeId ? <p className="text-sm text-muted-foreground">Employee identity comes from Organization.</p> : <div className="grid gap-3 sm:grid-cols-2">
          {([ ["firstName", "First name", "text", 100], ["lastName", "Last name", "text", 100], ["email", "Email", "email", 254],
            ["phone", "Phone", "tel", 40], ["address", "Address", "text", 600] ] as const).map(([property, label, type, maxLength]) => {
            const required = property === "firstName" || property === "lastName"
            return <FormField key={property} label={label} htmlFor={`${field}-${property}`} required={required}>
              <Input id={`${field}-${property}`} type={type} maxLength={maxLength} required={required} value={profile[property] ?? ""} onChange={event => set(property, event.target.value || null)} />
            </FormField>
          })}
        </div>}
        <RecruitmentChoice id={`${field}-source`} label="Recruitment source" optional options={options.sources} value={profile.sourceId ?? ""}
          change={value => set("sourceId", value || null)} />
        <FormField label="Skills, separated by commas" htmlFor={`${field}-skills`}>
          <Input id={`${field}-skills`} value={skills} onChange={event => setSkills(event.target.value)} maxLength={2000} />
        </FormField>
        <BackgroundFields value={profile.background} onChange={value => set("background", value)} field={field} />
      </fieldset>
      {error && <Alert variant="destructive">{error}</Alert>}
      <DialogActions><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save candidate"}</Button></DialogActions>
    </form>
  </Dialog>
}

function BackgroundFields({ value, onChange, field }: { value: Background; onChange: (value: Background) => void; field: string }) {
  const education = value.education ?? []
  const employment = value.employment ?? []
  const certifications = value.certifications ?? []
  return <div className="space-y-4">
    <section className="space-y-2" aria-label="Education">
      <h3 className="text-base font-medium">Education</h3>
      {education.map((row, index) => <div key={index} className="grid gap-2 rounded-md border p-2 sm:grid-cols-2">
        {([ ["institution", "Institution"], ["qualification", "Qualification"], ["field", "Field of study"] ] as const).map(([key, label]) =>
          <FormField key={key} label={label} htmlFor={`${field}-edu-${index}-${key}`} required={key !== "field"}>
            <Input id={`${field}-edu-${index}-${key}`} required={key !== "field"} maxLength={160} value={row[key] ?? ""} onChange={event => onChange({ ...value,
              education: education.map((item, i) => i === index ? { ...item, [key]: event.target.value } : item) })} />
          </FormField>)}
        <FormField label="Completion year" htmlFor={`${field}-edu-year-${index}`}><Input id={`${field}-edu-year-${index}`} type="number" min={1900} max={2200}
          value={row.completionYear ?? ""} onChange={event => onChange({ ...value, education: education.map((item, i) => i === index
            ? { ...item, completionYear: event.target.value ? Number(event.target.value) : null } : item) })} /></FormField>
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ ...value, education: education.filter((_, i) => i !== index) })}>Remove education entry</Button>
      </div>)}
      <Button type="button" size="sm" variant="outline" disabled={education.length >= 30} onClick={() => onChange({ ...value,
        education: [...education, { institution: "", qualification: "", field: null, completionYear: null }] })}>Add education</Button>
    </section>
    <section className="space-y-2" aria-label="Employment history">
      <h3 className="text-base font-medium">Employment history</h3>
      {employment.map((row, index) => <div key={index} className="grid gap-2 rounded-md border p-2 sm:grid-cols-2">
        {([ ["employer", "Employer", "text"], ["role", "Role", "text"], ["startedOn", "Start date", "date"], ["endedOn", "End date", "date"] ] as const).map(([key, label, type]) =>
          <FormField key={key} label={label} htmlFor={`${field}-job-${index}-${key}`} required={type === "text"}>
            <Input id={`${field}-job-${index}-${key}`} required={type === "text"} maxLength={160} type={type} value={row[key] ?? ""} onChange={event => onChange({ ...value,
              employment: employment.map((item, i) => i === index ? { ...item, [key]: event.target.value || null } : item) })} />
          </FormField>)}
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ ...value, employment: employment.filter((_, i) => i !== index) })}>Remove employment entry</Button>
      </div>)}
      <Button type="button" size="sm" variant="outline" disabled={employment.length >= 30} onClick={() => onChange({ ...value,
        employment: [...employment, { employer: "", role: "", startedOn: null, endedOn: null }] })}>Add employment</Button>
    </section>
    <section className="space-y-2" aria-label="Certifications">
      <h3 className="text-base font-medium">Certifications</h3>
      {certifications.map((row, index) => <div key={index} className="grid gap-2 rounded-md border p-2 sm:grid-cols-2">
        {([ ["name", "Certificate name", "text"], ["issuer", "Issuer", "text"], ["issuedOn", "Issue date", "date"], ["expiresOn", "Expiration date", "date"] ] as const).map(([key, label, type]) =>
          <FormField key={key} label={label} htmlFor={`${field}-cert-${index}-${key}`} required={key === "name"}>
            <Input id={`${field}-cert-${index}-${key}`} required={key === "name"} maxLength={160} type={type} value={row[key] ?? ""} onChange={event => onChange({ ...value,
              certifications: certifications.map((item, i) => i === index ? { ...item, [key]: event.target.value || null } : item) })} />
          </FormField>)}
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ ...value, certifications: certifications.filter((_, i) => i !== index) })}>Remove certificate</Button>
      </div>)}
      <Button type="button" size="sm" variant="outline" disabled={certifications.length >= 30} onClick={() => onChange({ ...value,
        certifications: [...certifications, { name: "", issuer: null, issuedOn: null, expiresOn: null }] })}>Add certification</Button>
    </section>
  </div>
}
