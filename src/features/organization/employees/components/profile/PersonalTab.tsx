import { useState } from "react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  ADDRESS_TYPE_OPTIONS,
  BLOOD_TYPE_OPTIONS,
  CIVIL_STATUS_OPTIONS,
  SEX_OPTIONS,
  optionLabel,
  type EmployeeProfile,
} from "@/features/organization/employees/schemas/employee-profile-schema"
import {
  AddButton,
  DeleteButton,
  EditButton,
  ProfileDetail,
  SectionHeader,
} from "./ProfileShared"
import {
  valueOrDash,
  type ProfileDeleteTarget,
  type ProfileEditor,
} from "./profile-utils"

type PersonalFocus = "all" | "personal" | "contact" | "government"

const focusTabs: { id: PersonalFocus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "personal", label: "Personal Information" },
  { id: "contact", label: "Contact and Address" },
  { id: "government", label: "Government IDs" },
]

export default function PersonalTab({
  profile,
  canEdit,
  onEdit,
  onDelete,
}: {
  profile: EmployeeProfile
  canEdit: boolean
  onEdit: (editor: ProfileEditor) => void
  onDelete: (target: ProfileDeleteTarget) => void
}) {
  const [focus, setFocus] = useState<PersonalFocus>("all")
  const personal = profile.personalInformation ?? null
  const contact = profile.contactInformation ?? null

  const showPersonal = focus === "all" || focus === "personal"
  const showContact = focus === "all" || focus === "contact"
  const showGovernment = focus === "all" || focus === "government"

  return <div className="space-y-6">
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Personal sections filter">
      {focusTabs.map(tab => (
        <Button key={tab.id} type="button" size="xs"
          variant={focus === tab.id ? "default" : "outline"}
          onClick={() => setFocus(tab.id)}>
          {tab.label}
        </Button>
      ))}
    </div>

    {showPersonal && (
      <section aria-labelledby="profile-personal-heading" className="space-y-3">
        <SectionHeader id="profile-personal-heading" title="Personal information"
          description="Birth, sex, civil status, citizenship and blood type."
          action={canEdit && <AddButton label={personal ? "Edit personal information" : "Add personal information"}
            onClick={() => onEdit({ kind: "personal", record: personal ?? undefined })}/>}/>
        {personal ? <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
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
    )}

    {showContact && (
      <div className="space-y-6">
        <section aria-labelledby="profile-contact-heading" className="space-y-3">
          <SectionHeader id="profile-contact-heading" title="Contact information"
            description="Personal email, mobile number and telephone number."
            action={canEdit && <AddButton label={contact ? "Edit contact information" : "Add contact information"}
              onClick={() => onEdit({ kind: "contact", record: contact ?? undefined })}/>}/>
          {contact ? <dl className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-3">
            <ProfileDetail label="Personal email">{valueOrDash(contact.personalEmail)}</ProfileDetail>
            <ProfileDetail label="Mobile number">{valueOrDash(contact.mobileNumber)}</ProfileDetail>
            <ProfileDetail label="Telephone number">{valueOrDash(contact.telephoneNumber)}</ProfileDetail>
          </dl> : <p className="text-sm text-muted-foreground">No contact information is recorded.</p>}
        </section>

        <section aria-labelledby="profile-addresses-heading" className="space-y-3">
          <SectionHeader id="profile-addresses-heading" title="Addresses"
            description="Residential, permanent and mailing addresses."
            action={canEdit && <AddButton label="Add address"
              onClick={() => onEdit({ kind: "address" })}/>}/>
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
                      onClick={() => onEdit({ kind: "address", record: address })}/>
                    <DeleteButton label={`Delete ${address.addressType} address`}
                      onClick={() => onDelete({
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
              onClick={() => onEdit({ kind: "emergency" })}/>}/>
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
                      onClick={() => onEdit({ kind: "emergency", record: contactItem })}/>
                    <DeleteButton label={`Delete emergency contact ${contactItem.fullName}`}
                      onClick={() => onDelete({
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
      </div>
    )}

    {showGovernment && (
      <section aria-labelledby="profile-government-heading" className="space-y-3">
        <SectionHeader id="profile-government-heading" title="Government identifications"
          description="GSIS, SSS, PhilHealth, Pag-IBIG, TIN and other Philippine government IDs."
          action={canEdit && <AddButton label="Add government identification"
            onClick={() => onEdit({ kind: "government" })}/>}/>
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
                    onClick={() => onEdit({ kind: "government", record: identification })}/>
                  <DeleteButton label={`Delete ${identification.idType} identification`}
                    onClick={() => onDelete({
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
    )}
  </div>
}
