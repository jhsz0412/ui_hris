import { useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import {
  deleteEmployeeAddress,
  deleteEmployeeEmergencyContact,
  deleteEmployeeFamilyMember,
  deleteEmployeeGovernmentIdentification,
} from "@/features/organization/employees/api/employee-profile-api"
import {
  AddressForm,
  ContactInformationForm,
  EmergencyContactForm,
  FamilyMemberForm,
  GovernmentIdentificationForm,
  PersonalInformationForm,
} from "@/features/organization/employees/components/EmployeeProfileForms"
import {
  useEmployeeProfile,
  useEmployeeProfileMutation,
} from "@/features/organization/employees/hooks/use-employee-profile"
import {
  formatEmployeeName,
  type Employee,
} from "@/features/organization/employees/schemas/employee-schema"
import {
  ADDRESS_TYPE_OPTIONS,
  BLOOD_TYPE_OPTIONS,
  CIVIL_STATUS_OPTIONS,
  FAMILY_RELATIONSHIP_OPTIONS,
  SEX_OPTIONS,
  optionLabel,
  type EmployeeAddress,
  type EmployeeContactInformation,
  type EmployeeEmergencyContact,
  type EmployeeFamilyMember,
  type EmployeeGovernmentIdentification,
  type EmployeePersonalInformation,
  type EmployeeProfile,
} from "@/features/organization/employees/schemas/employee-profile-schema"

type ProfileEditor =
  | { kind: "personal"; record?: EmployeePersonalInformation }
  | { kind: "contact"; record?: EmployeeContactInformation }
  | { kind: "address"; record?: EmployeeAddress }
  | { kind: "emergency"; record?: EmployeeEmergencyContact }
  | { kind: "family"; record?: EmployeeFamilyMember }
  | { kind: "government"; record?: EmployeeGovernmentIdentification }

type ProfileDeleteKind = "address" | "emergency" | "family" | "government"

type ProfileDeleteTarget = {
  kind: ProfileDeleteKind
  id: string
  rowVersion: string
  label: string
}

const deleteHeadings: Record<ProfileDeleteKind, string> = {
  address: "Remove address",
  emergency: "Remove emergency contact",
  family: "Remove family member",
  government: "Remove government identification",
}

function editorTitle(editor: ProfileEditor): string {
  switch (editor.kind) {
    case "personal": return editor.record ? "Edit personal information" : "Add personal information"
    case "contact": return editor.record ? "Edit contact information" : "Add contact information"
    case "address": return editor.record ? "Edit address" : "Add address"
    case "emergency": return editor.record ? "Edit emergency contact" : "Add emergency contact"
    case "family": return editor.record ? "Edit family member" : "Add family member"
    case "government": return editor.record ? "Edit government identification" : "Add government identification"
  }
}

function valueOrDash(value?: string | null): string {
  return value || "—"
}

function ProfileDetail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0 space-y-1">
    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
    <dd className="break-words text-sm text-foreground">{children}</dd>
  </div>
}

function SectionHeader({ id, title, description, action }: {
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

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button type="button" variant="outline" size="xs" aria-label={label} onClick={onClick}>
    <Pencil size={12} aria-hidden="true"/> Edit
  </Button>
}

function DeleteButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button type="button" variant="destructive" size="xs" aria-label={label} onClick={onClick}>
    <Trash2 size={12} aria-hidden="true"/> Delete
  </Button>
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button type="button" variant="outline" size="sm" onClick={onClick}>
    <Plus size={14} aria-hidden="true"/> {label}
  </Button>
}

export default function EmployeeProfileDialog({
  employee,
  canManage,
  onClose,
}: {
  employee: Employee
  canManage: boolean
  onClose: () => void
}) {
  const employeeId = employee.id
  const profileQuery = useEmployeeProfile(employeeId)
  const [editor, setEditor] = useState<ProfileEditor | null>(null)
  const [deleting, setDeleting] = useState<ProfileDeleteTarget | null>(null)
  const [notice, setNotice] = useState("")

  const deleteMutation = useEmployeeProfileMutation(employeeId,
    (variables: ProfileDeleteTarget) => {
      if (variables.kind === "address")
        return deleteEmployeeAddress(employeeId, variables.id, variables.rowVersion)
      if (variables.kind === "emergency")
        return deleteEmployeeEmergencyContact(employeeId, variables.id, variables.rowVersion)
      if (variables.kind === "family")
        return deleteEmployeeFamilyMember(employeeId, variables.id, variables.rowVersion)
      return deleteEmployeeGovernmentIdentification(employeeId, variables.id, variables.rowVersion)
    })
  const deletingBusy = deleteMutation.isPending

  function openEditor(next: ProfileEditor) {
    setNotice("")
    setDeleting(null)
    deleteMutation.reset()
    setEditor(next)
  }

  function requestDelete(target: ProfileDeleteTarget) {
    setNotice("")
    setEditor(null)
    deleteMutation.reset()
    setDeleting(target)
  }

  function handleSaved(message: string) {
    setEditor(null)
    setNotice(message)
  }

  async function confirmDelete() {
    if (!deleting) return
    const target = deleting
    try {
      await deleteMutation.mutateAsync(target)
      setDeleting(null)
      setNotice(`${target.label} removed.`)
    } catch {
      // Server errors are shown in the confirmation view.
    }
  }

  const identity = `${formatEmployeeName(employee)} · ${employee.employeeNumber}`
  const title = editor ? editorTitle(editor) : deleting ? deleteHeadings[deleting.kind] : "Employee 201 profile"
  const editorRecordId = editor && editor.record && "id" in editor.record ? editor.record.id : "new"
  const dialogKey = editor
    ? `editor-${editor.kind}-${editorRecordId}`
    : deleting ? `delete-${deleting.kind}-${deleting.id}` : "overview"

  function overview(profile: EmployeeProfile) {
    const canEdit = canManage && !profile.isArchived
    const personal = profile.personalInformation ?? null
    const contact = profile.contactInformation ?? null

    return <div className="space-y-5">
      {profile.isArchived && <Alert variant="info" role="status">
        This employee record is archived and read-only.
      </Alert>}
      {notice && <Alert variant="success" role="status">{notice}</Alert>}

      <section aria-labelledby="profile-personal-heading" className="space-y-3">
        <SectionHeader id="profile-personal-heading" title="Personal information"
          description="Birth, sex, civil status, citizenship and blood type."
          action={canEdit && <AddButton label={personal ? "Edit personal information" : "Add personal information"}
            onClick={() => openEditor({ kind: "personal", record: personal ?? undefined })}/>}/>
        {personal ? <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
          <ProfileDetail label="Birth date">{personal.birthDate}</ProfileDetail>
          <ProfileDetail label="Birthplace">{valueOrDash(personal.birthPlace)}</ProfileDetail>
          <ProfileDetail label="Sex">{optionLabel(SEX_OPTIONS, personal.sexCode)}</ProfileDetail>
          <ProfileDetail label="Civil status">
            {personal.civilStatusCode ? optionLabel(CIVIL_STATUS_OPTIONS, personal.civilStatusCode) : "—"}
          </ProfileDetail>
          <ProfileDetail label="Citizenship">{valueOrDash(personal.citizenship)}</ProfileDetail>
          <ProfileDetail label="Blood type">
            {personal.bloodType ? optionLabel(BLOOD_TYPE_OPTIONS, personal.bloodType) : "—"}
          </ProfileDetail>
        </dl> : <p className="text-sm text-muted-foreground">No personal information is recorded.</p>}
      </section>

      <section aria-labelledby="profile-contact-heading" className="space-y-3">
        <SectionHeader id="profile-contact-heading" title="Contact information"
          description="Personal email, mobile number and telephone number."
          action={canEdit && <AddButton label={contact ? "Edit contact information" : "Add contact information"}
            onClick={() => openEditor({ kind: "contact", record: contact ?? undefined })}/>}/>
        {contact ? <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
          <ProfileDetail label="Personal email">{valueOrDash(contact.personalEmail)}</ProfileDetail>
          <ProfileDetail label="Mobile number">{valueOrDash(contact.mobileNumber)}</ProfileDetail>
          <ProfileDetail label="Telephone number">{valueOrDash(contact.telephoneNumber)}</ProfileDetail>
        </dl> : <p className="text-sm text-muted-foreground">No contact information is recorded.</p>}
      </section>

      <section aria-labelledby="profile-addresses-heading" className="space-y-3">
        <SectionHeader id="profile-addresses-heading" title="Addresses"
          description="One residential, permanent and mailing address per employee."
          action={canEdit && <AddButton label="Add address"
            onClick={() => openEditor({ kind: "address" })}/>}/>
        {profile.addresses.length === 0
          ? <p className="text-sm text-muted-foreground">No addresses are recorded.</p>
          : <ul className="space-y-3">
            {profile.addresses.map(address => <li key={address.id}
              className="space-y-2 rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{optionLabel(ADDRESS_TYPE_OPTIONS, address.addressType)}</Badge>
                  <p className="text-sm font-medium text-foreground">{address.addressLine1}</p>
                </div>
                {canEdit && <div className="flex flex-wrap gap-1.5">
                  <EditButton label={`Edit ${address.addressType} address`}
                    onClick={() => openEditor({ kind: "address", record: address })}/>
                  <DeleteButton label={`Delete ${address.addressType} address`}
                    onClick={() => requestDelete({
                      kind: "address", id: address.id, rowVersion: address.rowVersion,
                      label: `${address.addressType} address`,
                    })}/>
                </div>}
              </div>
              <p className="text-sm text-muted-foreground">
                {[address.addressLine2, address.barangay,
                  `${address.city}, ${address.province}${address.postalCode ? ` ${address.postalCode}` : ""}`,
                  address.country].filter(Boolean).join(", ")}
              </p>
            </li>)}
          </ul>}
      </section>

      <section aria-labelledby="profile-emergency-heading" className="space-y-3">
        <SectionHeader id="profile-emergency-heading" title="Emergency contacts"
          description="People to notify in an emergency."
          action={canEdit && <AddButton label="Add emergency contact"
            onClick={() => openEditor({ kind: "emergency" })}/>}/>
        {profile.emergencyContacts.length === 0
          ? <p className="text-sm text-muted-foreground">No emergency contacts are recorded.</p>
          : <ul className="space-y-3">
            {profile.emergencyContacts.map(contactItem => <li key={contactItem.id}
              className="space-y-2 rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{contactItem.fullName}</p>
                  <Badge variant="outline">{contactItem.relationship}</Badge>
                </div>
                {canEdit && <div className="flex flex-wrap gap-1.5">
                  <EditButton label={`Edit emergency contact ${contactItem.fullName}`}
                    onClick={() => openEditor({ kind: "emergency", record: contactItem })}/>
                  <DeleteButton label={`Delete emergency contact ${contactItem.fullName}`}
                    onClick={() => requestDelete({
                      kind: "emergency", id: contactItem.id, rowVersion: contactItem.rowVersion,
                      label: `Emergency contact ${contactItem.fullName}`,
                    })}/>
                </div>}
              </div>
              <p className="text-sm text-foreground">{contactItem.contactNumber}</p>
              {contactItem.address && <p className="text-sm text-muted-foreground">{contactItem.address}</p>}
            </li>)}
          </ul>}
      </section>

      <section aria-labelledby="profile-family-heading" className="space-y-3">
        <SectionHeader id="profile-family-heading" title="Family members and dependents"
          description="Spouse, parents, children, siblings and other dependents."
          action={canEdit && <AddButton label="Add family member"
            onClick={() => openEditor({ kind: "family" })}/>}/>
        {profile.familyMembers.length === 0
          ? <p className="text-sm text-muted-foreground">No family members are recorded.</p>
          : <ul className="space-y-3">
            {profile.familyMembers.map(member => <li key={member.id}
              className="space-y-2 rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{member.fullName}</p>
                  <Badge variant="outline">{optionLabel(FAMILY_RELATIONSHIP_OPTIONS, member.relationship)}</Badge>
                  {member.isDependent && <Badge variant="info">Dependent</Badge>}
                </div>
                {canEdit && <div className="flex flex-wrap gap-1.5">
                  <EditButton label={`Edit family member ${member.fullName}`}
                    onClick={() => openEditor({ kind: "family", record: member })}/>
                  <DeleteButton label={`Delete family member ${member.fullName}`}
                    onClick={() => requestDelete({
                      kind: "family", id: member.id, rowVersion: member.rowVersion,
                      label: `Family member ${member.fullName}`,
                    })}/>
                </div>}
              </div>
              <p className="text-sm text-muted-foreground">
                {[
                  member.dateOfBirth ? `Born ${member.dateOfBirth}` : null,
                  member.sexCode ? `Sex: ${optionLabel(SEX_OPTIONS, member.sexCode)}` : null,
                  member.occupation ? `Occupation: ${member.occupation}` : null,
                  member.employer ? `Employer: ${member.employer}` : null,
                  member.contactNumber ? `Contact: ${member.contactNumber}` : null,
                ].filter(Boolean).join(" · ") || "No additional details recorded."}
              </p>
            </li>)}
          </ul>}
      </section>

      <section aria-labelledby="profile-government-heading" className="space-y-3">
        <SectionHeader id="profile-government-heading" title="Government identifications"
          description="GSIS, SSS, PhilHealth, Pag-IBIG, TIN and other Philippine government IDs."
          action={canEdit && <AddButton label="Add government identification"
            onClick={() => openEditor({ kind: "government" })}/>}/>
        {profile.identifiersMasked && <Alert variant="info" role="status">
          Identification numbers are masked. Viewing full numbers requires employees.identifiers.read.
        </Alert>}
        {profile.governmentIdentifications.length === 0
          ? <p className="text-sm text-muted-foreground">No government identifications are recorded.</p>
          : <ul className="space-y-3">
            {profile.governmentIdentifications.map(identification => <li key={identification.id}
              className="space-y-2 rounded-lg border border-border bg-card p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{identification.idType}</Badge>
                  <span className="font-mono text-sm text-foreground">{identification.number}</span>
                  <Badge variant={identification.isMasked ? "warning" : "success"}>
                    {identification.isMasked ? "Masked" : "Full number"}
                  </Badge>
                </div>
                {canEdit && <div className="flex flex-wrap gap-1.5">
                  <EditButton label={`Edit ${identification.idType} identification`}
                    onClick={() => openEditor({ kind: "government", record: identification })}/>
                  <DeleteButton label={`Delete ${identification.idType} identification`}
                    onClick={() => requestDelete({
                      kind: "government", id: identification.id, rowVersion: identification.rowVersion,
                      label: `${identification.idType} identification`,
                    })}/>
                </div>}
              </div>
              <p className="text-xs text-muted-foreground">
                {`Issued ${identification.issueDate ?? "—"} · Expires ${identification.expiryDate ?? "—"}`}
              </p>
            </li>)}
          </ul>}
      </section>

      {!canEdit && !profile.isArchived && <Alert variant="info" role="status">
        You have read-only access to the employee profile. Contact an administrator to make changes.
      </Alert>}
    </div>
  }

  function editorContent(current: ProfileEditor) {
    const callbacks = { employeeId, onCancel: () => setEditor(null), onSaved: handleSaved }
    if (current.kind === "personal")
      return <PersonalInformationForm {...callbacks} record={current.record ?? null}/>
    if (current.kind === "contact")
      return <ContactInformationForm {...callbacks} record={current.record ?? null}/>
    if (current.kind === "address")
      return <AddressForm {...callbacks} record={current.record}/>
    if (current.kind === "emergency")
      return <EmergencyContactForm {...callbacks} record={current.record}/>
    if (current.kind === "family")
      return <FamilyMemberForm {...callbacks} record={current.record}/>
    return <GovernmentIdentificationForm {...callbacks} record={current.record}/>
  }

  return <Dialog
    key={dialogKey}
    title={title}
    description={identity}
    onClose={() => { if (!deletingBusy) onClose() }}
    size="xl"
  >
    {editor ? editorContent(editor) : deleting ? <div className="space-y-4">
      <Alert variant="warning">
        {`Remove the ${deleting.label} from this employee profile? This change is audited and cannot be undone.`}
      </Alert>
      {deleteMutation.error && <Alert variant="destructive">{deleteMutation.error.message}</Alert>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={() => setDeleting(null)} disabled={deletingBusy}>
          Cancel
        </Button>
        <Button type="button" variant="destructive" onClick={confirmDelete} disabled={deletingBusy}>
          {deletingBusy ? "Removing…" : "Remove"}
        </Button>
      </div>
    </div> : profileQuery.isPending ? <p role="status">Loading employee profile…</p> :
      profileQuery.isError ? <div className="space-y-3">
        <Alert variant="destructive">{profileQuery.error.message}</Alert>
        <Button type="button" variant="outline" onClick={() => profileQuery.refetch()}
          disabled={profileQuery.isFetching}>Retry</Button>
      </div> :
        profileQuery.data ? overview(profileQuery.data) : null}
  </Dialog>
}
