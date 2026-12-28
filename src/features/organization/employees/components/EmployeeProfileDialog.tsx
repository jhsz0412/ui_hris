import { useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { usePermission } from "@/features/auth/hooks/use-account"
import {
  deleteEmployeeAddress,
  deleteEmployeeEducation,
  deleteEmployeeEligibility,
  deleteEmployeeEmergencyContact,
  deleteEmployeeFamilyMember,
  deleteEmployeeGovernmentIdentification,
  deleteEmployeeLicense,
  deleteEmployeeReference,
  deleteEmployeeSkill,
  deleteEmployeeTraining,
  deleteEmployeeWorkExperience,
} from "@/features/organization/employees/api/employee-profile-api"
import EmployeeDocumentsSection from "@/features/organization/employees/components/EmployeeDocumentsSection"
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
  type EmployeeEducation,
  type EmployeeEligibility,
  type EmployeeEmergencyContact,
  type EmployeeFamilyMember,
  type EmployeeGovernmentIdentification,
  type EmployeeLicense,
  type EmployeePersonalInformation,
  type EmployeeProfile,
  type EmployeeReference,
  type EmployeeSkill,
  type EmployeeTraining,
  type EmployeeWorkExperience,
} from "@/features/organization/employees/schemas/employee-profile-schema"

type ProfileEditor =
  | { kind: "personal"; record?: EmployeePersonalInformation }
  | { kind: "contact"; record?: EmployeeContactInformation }
  | { kind: "address"; record?: EmployeeAddress }
  | { kind: "emergency"; record?: EmployeeEmergencyContact }
  | { kind: "family"; record?: EmployeeFamilyMember }
  | { kind: "government"; record?: EmployeeGovernmentIdentification }
  | { kind: "education"; record?: EmployeeEducation }
  | { kind: "work"; record?: EmployeeWorkExperience }
  | { kind: "eligibility"; record?: EmployeeEligibility }
  | { kind: "license"; record?: EmployeeLicense }
  | { kind: "training"; record?: EmployeeTraining }
  | { kind: "skill"; record?: EmployeeSkill }
  | { kind: "reference"; record?: EmployeeReference }

type ProfileDeleteKind =
  | "address"
  | "emergency"
  | "family"
  | "government"
  | "education"
  | "work"
  | "eligibility"
  | "license"
  | "training"
  | "skill"
  | "reference"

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
  education: "Remove education record",
  work: "Remove work experience",
  eligibility: "Remove eligibility",
  license: "Remove license",
  training: "Remove training record",
  skill: "Remove skill",
  reference: "Remove reference",
}

function editorTitle(editor: ProfileEditor): string {
  switch (editor.kind) {
    case "personal": return editor.record ? "Edit personal information" : "Add personal information"
    case "contact": return editor.record ? "Edit contact information" : "Add contact information"
    case "address": return editor.record ? "Edit address" : "Add address"
    case "emergency": return editor.record ? "Edit emergency contact" : "Add emergency contact"
    case "family": return editor.record ? "Edit family member" : "Add family member"
    case "government": return editor.record ? "Edit government identification" : "Add government identification"
    case "education": return editor.record ? "Edit education record" : "Add education record"
    case "work": return editor.record ? "Edit work experience" : "Add work experience"
    case "eligibility": return editor.record ? "Edit eligibility" : "Add eligibility"
    case "license": return editor.record ? "Edit license" : "Add license"
    case "training": return editor.record ? "Edit training record" : "Add training record"
    case "skill": return editor.record ? "Edit skill" : "Add skill"
    case "reference": return editor.record ? "Edit reference" : "Add reference"
  }
}

function valueOrDash(value?: string | null): string {
  return value || "—"
}

function dateRange(start: string, end?: string | null): string {
  return `${start} – ${end || "Present"}`
}

function formatHours(hours: number): string {
  return `${hours} ${hours === 1 ? "hour" : "hours"}`
}

function licenseNotice(licenses: EmployeeLicense[]): string {
  const expired = licenses.filter(item => item.isExpired).length
  const expiringSoon = licenses.filter(item => item.isExpiringSoon).length
  const parts: string[] = []
  if (expired > 0) parts.push(`${expired} ${expired === 1 ? "license has" : "licenses have"} expired`)
  if (expiringSoon > 0) {
    parts.push(`${expiringSoon} ${expiringSoon === 1 ? "license is" : "licenses are"} expiring within 30 days`)
  }
  return `License expiration notice: ${parts.join("; ")}.`
}

type DataTableColumn<T> = {
  header: string
  render: (row: T) => React.ReactNode
  className?: string
}

function DataTable<T extends { id: string }>({ label, columns, rows, actions }: {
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
  const canReadDocuments = usePermission("employees.documents.read")
  const canManageDocuments = usePermission("employees.documents.manage")
  const canVerifyDocuments = usePermission("employees.documents.verify")
  const profileQuery = useEmployeeProfile(employeeId)
  const [editor, setEditor] = useState<ProfileEditor | null>(null)
  const [deleting, setDeleting] = useState<ProfileDeleteTarget | null>(null)
  const [notice, setNotice] = useState("")
  const [section, setSection] = useState<"profile" | "documents">("profile")

  const deleteMutation = useEmployeeProfileMutation(employeeId,
    (variables: ProfileDeleteTarget) => {
      switch (variables.kind) {
        case "address": return deleteEmployeeAddress(employeeId, variables.id, variables.rowVersion)
        case "emergency": return deleteEmployeeEmergencyContact(employeeId, variables.id, variables.rowVersion)
        case "family": return deleteEmployeeFamilyMember(employeeId, variables.id, variables.rowVersion)
        case "government": return deleteEmployeeGovernmentIdentification(employeeId, variables.id, variables.rowVersion)
        case "education": return deleteEmployeeEducation(employeeId, variables.id, variables.rowVersion)
        case "work": return deleteEmployeeWorkExperience(employeeId, variables.id, variables.rowVersion)
        case "eligibility": return deleteEmployeeEligibility(employeeId, variables.id, variables.rowVersion)
        case "license": return deleteEmployeeLicense(employeeId, variables.id, variables.rowVersion)
        case "training": return deleteEmployeeTraining(employeeId, variables.id, variables.rowVersion)
        case "skill": return deleteEmployeeSkill(employeeId, variables.id, variables.rowVersion)
        case "reference": return deleteEmployeeReference(employeeId, variables.id, variables.rowVersion)
      }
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
      <div role="tablist" aria-label="Employee 201 sections" className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/30 p-1">
        <Button type="button" role="tab" aria-selected={section === "profile"}
          variant={section === "profile" ? "default" : "ghost"} size="sm"
          onClick={() => setSection("profile")}>Profile</Button>
        {canReadDocuments && <Button type="button" role="tab" aria-selected={section === "documents"}
          variant={section === "documents" ? "default" : "ghost"} size="sm"
          onClick={() => setSection("documents")}>Documents</Button>}
      </div>
      {section === "documents" && canReadDocuments
        ? <EmployeeDocumentsSection employeeId={employeeId} canManage={canManageDocuments}
          canVerify={canVerifyDocuments} isArchived={profile.isArchived}/>
        : <>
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

      <section aria-labelledby="profile-education-heading" className="space-y-3">
        <SectionHeader id="profile-education-heading" title="Educational background"
          description="Schools, degrees, attendance dates and honors."
          action={canEdit && <AddButton label="Add education record"
            onClick={() => openEditor({ kind: "education" })}/>}/>
        {profile.education.length === 0
          ? <p className="text-sm text-muted-foreground">No educational background is recorded.</p>
          : <DataTable label="Educational background records" rows={profile.education}
            actions={canEdit ? education => <>
              <EditButton label={`Edit education ${education.school}`}
                onClick={() => openEditor({ kind: "education", record: education })}/>
              <DeleteButton label={`Delete education ${education.school}`}
                onClick={() => requestDelete({
                  kind: "education", id: education.id, rowVersion: education.rowVersion,
                  label: `education record (${education.school})`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Level", render: education => education.educationLevel },
              { header: "School or institution", render: education => education.school },
              { header: "Degree or course", render: education => valueOrDash(education.degree) },
              { header: "Attendance", render: education => dateRange(education.startDate, education.endDate) },
              { header: "Honors", render: education => valueOrDash(education.honors) },
            ]}/>}
      </section>

      <section aria-labelledby="profile-work-heading" className="space-y-3">
        <SectionHeader id="profile-work-heading" title="Work experience"
          description="Previous employers, positions, employment periods and responsibilities."
          action={canEdit && <AddButton label="Add work experience"
            onClick={() => openEditor({ kind: "work" })}/>}/>
        {profile.workExperiences.length === 0
          ? <p className="text-sm text-muted-foreground">No work experience is recorded.</p>
          : <DataTable label="Work experience records" rows={profile.workExperiences}
            actions={canEdit ? experience => <>
              <EditButton label={`Edit work experience ${experience.employer}`}
                onClick={() => openEditor({ kind: "work", record: experience })}/>
              <DeleteButton label={`Delete work experience ${experience.employer}`}
                onClick={() => requestDelete({
                  kind: "work", id: experience.id, rowVersion: experience.rowVersion,
                  label: `work experience at ${experience.employer}`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Employer", render: experience => experience.employer },
              { header: "Position", render: experience => experience.position },
              {
                header: "Employment period",
                render: experience => dateRange(experience.startDate, experience.endDate),
              },
              {
                header: "Responsibilities", className: "min-w-56 max-w-80",
                render: experience => <span className="whitespace-pre-wrap">
                  {valueOrDash(experience.responsibilities)}
                </span>,
              },
            ]}/>}
      </section>

      <section aria-labelledby="profile-eligibility-heading" className="space-y-3">
        <SectionHeader id="profile-eligibility-heading" title="Civil service eligibility"
          description="Eligibility examinations, ratings and license references."
          action={canEdit && <AddButton label="Add eligibility"
            onClick={() => openEditor({ kind: "eligibility" })}/>}/>
        {profile.eligibilities.length === 0
          ? <p className="text-sm text-muted-foreground">No eligibilities are recorded.</p>
          : <DataTable label="Eligibility records" rows={profile.eligibilities}
            actions={canEdit ? eligibility => <>
              <EditButton label={`Edit eligibility ${eligibility.eligibilityType}`}
                onClick={() => openEditor({ kind: "eligibility", record: eligibility })}/>
              <DeleteButton label={`Delete eligibility ${eligibility.eligibilityType}`}
                onClick={() => requestDelete({
                  kind: "eligibility", id: eligibility.id, rowVersion: eligibility.rowVersion,
                  label: `eligibility (${eligibility.eligibilityType})`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Eligibility", render: eligibility => eligibility.eligibilityType },
              { header: "Rating", render: eligibility => valueOrDash(eligibility.rating) },
              { header: "Examination date", render: eligibility => eligibility.examinationDate },
              { header: "License reference", render: eligibility => valueOrDash(eligibility.licenseReference) },
            ]}/>}
      </section>

      <section aria-labelledby="profile-license-heading" className="space-y-3">
        <SectionHeader id="profile-license-heading" title="Professional licenses and certifications"
          description="License numbers, issuing authorities, issuance and expiration dates."
          action={canEdit && <AddButton label="Add license"
            onClick={() => openEditor({ kind: "license" })}/>}/>
        {profile.licenses.some(item => item.isExpired || item.isExpiringSoon) &&
          <Alert variant="warning" role="status">{licenseNotice(profile.licenses)}</Alert>}
        {profile.licenses.length === 0
          ? <p className="text-sm text-muted-foreground">No licenses or certifications are recorded.</p>
          : <DataTable label="Professional licenses and certifications" rows={profile.licenses}
            actions={canEdit ? license => <>
              <EditButton label={`Edit license ${license.licenseName}`}
                onClick={() => openEditor({ kind: "license", record: license })}/>
              <DeleteButton label={`Delete license ${license.licenseName}`}
                onClick={() => requestDelete({
                  kind: "license", id: license.id, rowVersion: license.rowVersion,
                  label: `license ${license.licenseName}`,
                })}/>
            </> : undefined}
            columns={[
              { header: "License or certification", render: license => license.licenseName },
              {
                header: "License number",
                render: license => <span className="font-mono">{license.licenseNumber}</span>,
              },
              { header: "Issuing authority", render: license => license.issuingAuthority },
              { header: "Issued", render: license => license.issueDate },
              { header: "Expires", render: license => license.expirationDate ?? "No expiration" },
              {
                header: "Status",
                render: license => license.isExpired
                  ? <Badge variant="destructive">Expired</Badge>
                  : license.isExpiringSoon
                    ? <Badge variant="warning">Expiring soon</Badge>
                    : <Badge variant="success">Valid</Badge>,
              },
            ]}/>}
      </section>

      <section aria-labelledby="profile-training-heading" className="space-y-3">
        <SectionHeader id="profile-training-heading" title="Training and seminars"
          description="Training titles, providers, dates and training hours."
          action={canEdit && <AddButton label="Add training record"
            onClick={() => openEditor({ kind: "training" })}/>}/>
        {profile.trainings.length === 0
          ? <p className="text-sm text-muted-foreground">No training or seminars are recorded.</p>
          : <DataTable label="Training and seminar records" rows={profile.trainings}
            actions={canEdit ? training => <>
              <EditButton label={`Edit training ${training.trainingTitle}`}
                onClick={() => openEditor({ kind: "training", record: training })}/>
              <DeleteButton label={`Delete training ${training.trainingTitle}`}
                onClick={() => requestDelete({
                  kind: "training", id: training.id, rowVersion: training.rowVersion,
                  label: `training record "${training.trainingTitle}"`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Training", render: training => training.trainingTitle },
              { header: "Provider", render: training => training.provider },
              { header: "Dates", render: training => dateRange(training.startDate, training.endDate) },
              { header: "Hours", render: training => formatHours(training.trainingHours) },
            ]}/>}
      </section>

      <section aria-labelledby="profile-skill-heading" className="space-y-3">
        <SectionHeader id="profile-skill-heading" title="Skills"
          description="Skill names, categories and proficiency levels."
          action={canEdit && <AddButton label="Add skill" onClick={() => openEditor({ kind: "skill" })}/>}/>
        {profile.skills.length === 0
          ? <p className="text-sm text-muted-foreground">No skills are recorded.</p>
          : <DataTable label="Skill records" rows={profile.skills}
            actions={canEdit ? skill => <>
              <EditButton label={`Edit skill ${skill.skillName}`}
                onClick={() => openEditor({ kind: "skill", record: skill })}/>
              <DeleteButton label={`Delete skill ${skill.skillName}`}
                onClick={() => requestDelete({
                  kind: "skill", id: skill.id, rowVersion: skill.rowVersion,
                  label: `skill ${skill.skillName}`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Skill", render: skill => skill.skillName },
              { header: "Category", render: skill => skill.category },
              { header: "Proficiency", render: skill => skill.proficiency },
            ]}/>}
      </section>

      <section aria-labelledby="profile-reference-heading" className="space-y-3">
        <SectionHeader id="profile-reference-heading" title="Professional references"
          description="Reference names, relationships and contact details."
          action={canEdit && <AddButton label="Add reference"
            onClick={() => openEditor({ kind: "reference" })}/>}/>
        {profile.references.length === 0
          ? <p className="text-sm text-muted-foreground">No professional references are recorded.</p>
          : <DataTable label="Professional reference records" rows={profile.references}
            actions={canEdit ? reference => <>
              <EditButton label={`Edit reference ${reference.referenceName}`}
                onClick={() => openEditor({ kind: "reference", record: reference })}/>
              <DeleteButton label={`Delete reference ${reference.referenceName}`}
                onClick={() => requestDelete({
                  kind: "reference", id: reference.id, rowVersion: reference.rowVersion,
                  label: `reference ${reference.referenceName}`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Name", render: reference => reference.referenceName },
              { header: "Relationship", render: reference => reference.relationship },
              {
                header: "Contact details", className: "min-w-56 max-w-80",
                render: reference => <span className="whitespace-pre-wrap">{reference.contactDetails}</span>,
              },
            ]}/>}
      </section>

      {!canEdit && !profile.isArchived && <Alert variant="info" role="status">
        You have read-only access to the employee profile. Contact an administrator to make changes.
      </Alert>}
        </>}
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
    if (current.kind === "education")
      return <EducationForm {...callbacks} record={current.record}/>
    if (current.kind === "work")
      return <WorkExperienceForm {...callbacks} record={current.record}/>
    if (current.kind === "eligibility")
      return <EligibilityForm {...callbacks} record={current.record}/>
    if (current.kind === "license")
      return <LicenseForm {...callbacks} record={current.record}/>
    if (current.kind === "training")
      return <TrainingForm {...callbacks} record={current.record}/>
    if (current.kind === "skill")
      return <SkillForm {...callbacks} record={current.record}/>
    if (current.kind === "reference")
      return <ReferenceForm {...callbacks} record={current.record}/>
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
