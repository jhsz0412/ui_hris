import { Pencil, Plus, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import {
  AddressForm,
  ContactInformationForm,
  EmergencyContactForm,
  FamilyMemberForm,
  GovernmentIdentificationForm,
  PersonalInformationForm,
} from "@/features/organization/employees/components/EmployeeProfileForms"
import {
  EducationForm,
  EligibilityForm,
  LicenseForm,
  ReferenceForm,
  SkillForm,
  TrainingForm,
  WorkExperienceForm,
} from "@/features/organization/employees/components/EmployeeProfessionalForms"
import {
  deleteHeadings,
  editorTitle,
  type ProfileDeleteTarget,
  type ProfileEditor,
} from "./profile-utils"

export type DataTableColumn<T> = {
  header: string
  render: (row: T) => React.ReactNode
  className?: string
}

export function DataTable<T extends { id: string }>({ label, columns, rows, actions }: {
  label: string
  columns: DataTableColumn<T>[]
  rows: T[]
  actions?: (row: T) => React.ReactNode
}) {
  return <div className="overflow-x-auto rounded-lg border border-border bg-card">
    <table className="w-full border-collapse text-left text-sm" aria-label={label}>
      <thead>
        <tr className="border-b border-border bg-muted/40">
          {columns.map(column => <th key={column.header} scope="col"
            className="whitespace-nowrap px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {column.header}
          </th>)}
          {actions && <th scope="col"
            className="whitespace-nowrap px-3 py-2 text-right text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Actions
          </th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map(row => <tr key={row.id} className="align-top">
          {columns.map(column => <td key={column.header}
            className={`px-3 py-2 text-foreground ${column.className ?? ""}`}>
            {column.render(row)}
          </td>)}
          {actions && <td className="whitespace-nowrap px-3 py-2 text-right">
            <div className="flex justify-end gap-1.5">{actions(row)}</div>
          </td>}
        </tr>)}
      </tbody>
    </table>
  </div>
}

export function ProfileDetail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0 space-y-1">
    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
    <dd className="break-words text-sm text-foreground">{children}</dd>
  </div>
}

export function SectionHeader({ id, title, description, action }: {
  id: string
  title: string
  description: string
  action?: React.ReactNode
}) {
  return <div className="flex flex-wrap items-start justify-between gap-2">
    <div>
      <h3 id={id} className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
    {action}
  </div>
}

export function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button type="button" variant="outline" size="xs" aria-label={label} onClick={onClick}>
    <Pencil size={12} aria-hidden="true"/> Edit
  </Button>
}

export function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button type="button" variant="destructive" size="xs" aria-label={label} onClick={onClick}>
    <Trash2 size={12} aria-hidden="true"/> Delete
  </Button>
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button type="button" variant="outline" size="sm" onClick={onClick}>
    <Plus size={14} aria-hidden="true"/> {label}
  </Button>
}

export function ProfileEditorDialog({
  employeeId,
  identity,
  editor,
  onClose,
  onSaved,
}: {
  employeeId: string
  identity: string
  editor: ProfileEditor
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const callbacks = { employeeId, onCancel: onClose, onSaved }
  const recordId = editor.record && "id" in editor.record ? editor.record.id : "new"

  function content() {
    switch (editor.kind) {
      case "personal": return <PersonalInformationForm {...callbacks} record={editor.record ?? null}/>
      case "contact": return <ContactInformationForm {...callbacks} record={editor.record ?? null}/>
      case "address": return <AddressForm {...callbacks} record={editor.record}/>
      case "emergency": return <EmergencyContactForm {...callbacks} record={editor.record}/>
      case "family": return <FamilyMemberForm {...callbacks} record={editor.record}/>
      case "government": return <GovernmentIdentificationForm {...callbacks} record={editor.record}/>
      case "education": return <EducationForm {...callbacks} record={editor.record}/>
      case "work": return <WorkExperienceForm {...callbacks} record={editor.record}/>
      case "eligibility": return <EligibilityForm {...callbacks} record={editor.record}/>
      case "license": return <LicenseForm {...callbacks} record={editor.record}/>
      case "training": return <TrainingForm {...callbacks} record={editor.record}/>
      case "skill": return <SkillForm {...callbacks} record={editor.record}/>
      case "reference": return <ReferenceForm {...callbacks} record={editor.record}/>
    }
  }

  return <Dialog
    key={`editor-${editor.kind}-${recordId}`}
    title={editorTitle(editor)}
    description={identity}
    onClose={onClose}
    size="lg"
  >
    {content()}
  </Dialog>
}

export function ProfileDeleteDialog({
  identity,
  deleting,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  identity: string
  deleting: ProfileDeleteTarget
  busy: boolean
  error?: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return <Dialog
    title={deleteHeadings[deleting.kind]}
    description={identity}
    onClose={() => { if (!busy) onCancel() }}
    size="md"
  >
    <div className="space-y-4">
      <Alert variant="warning">
        {`Remove the ${deleting.label} from this employee profile? This change is audited and cannot be undone.`}
      </Alert>
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="button" variant="destructive" onClick={onConfirm} disabled={busy}>
          {busy ? "Removing…" : "Remove"}
        </Button>
      </div>
    </div>
  </Dialog>
}
