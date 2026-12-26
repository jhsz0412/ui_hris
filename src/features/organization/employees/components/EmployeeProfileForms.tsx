import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import {
  createEmployeeAddress,
  createEmployeeEmergencyContact,
  createEmployeeFamilyMember,
  createEmployeeGovernmentIdentification,
  saveEmployeeContactInformation,
  saveEmployeePersonalInformation,
  updateEmployeeAddress,
  updateEmployeeEmergencyContact,
  updateEmployeeFamilyMember,
  updateEmployeeGovernmentIdentification,
} from "@/features/organization/employees/api/employee-profile-api"
import { useEmployeeProfileMutation } from "@/features/organization/employees/hooks/use-employee-profile"
import {
  ADDRESS_TYPE_OPTIONS,
  BLOOD_TYPE_OPTIONS,
  CIVIL_STATUS_OPTIONS,
  FAMILY_RELATIONSHIP_OPTIONS,
  GOVERNMENT_ID_TYPE_OPTIONS,
  SEX_OPTIONS,
  addressFormSchema,
  contactInformationFormSchema,
  emergencyContactFormSchema,
  familyMemberFormSchema,
  governmentIdentificationFormSchema,
  personalInformationFormSchema,
  toAddressPayload,
  toContactInformationPayload,
  toEmergencyContactPayload,
  toFamilyMemberPayload,
  toGovernmentIdentificationPayload,
  toPersonalInformationPayload,
  type AddressFormInput,
  type ContactInformationFormInput,
  type EmergencyContactFormInput,
  type EmployeeAddress,
  type EmployeeContactInformation,
  type EmployeeEmergencyContact,
  type EmployeeFamilyMember,
  type EmployeeGovernmentIdentification,
  type EmployeePersonalInformation,
  type FamilyMemberFormInput,
  type GovernmentIdentificationFormInput,
  type PersonalInformationFormInput,
} from "@/features/organization/employees/schemas/employee-profile-schema"

export const textareaClass =
  "w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 dark:bg-input/30"

export type FormCallbacks = {
  employeeId: string
  onCancel: () => void
  onSaved: (message: string) => void
}

export function FormActions({ saving, onCancel, submitLabel }: {
  saving: boolean
  onCancel: () => void
  submitLabel: string
}) {
  return <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
    <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button>
    <Button type="submit" disabled={saving}>{saving ? "Saving…" : submitLabel}</Button>
  </div>
}

export function PersonalInformationForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeePersonalInformation | null }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toPersonalInformationPayload>) =>
    saveEmployeePersonalInformation(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<PersonalInformationFormInput>({
    resolver: zodResolver(personalInformationFormSchema),
    defaultValues: {
      birthDate: record?.birthDate ?? "",
      birthPlace: record?.birthPlace ?? "",
      sexCode: record?.sexCode ?? "",
      civilStatusCode: record?.civilStatusCode ?? "",
      citizenship: record?.citizenship ?? "",
      bloodType: record?.bloodType ?? "",
    },
  })

  async function submit(values: PersonalInformationFormInput) {
    try {
      await mutation.mutateAsync(toPersonalInformationPayload(values, record?.rowVersion))
      onSaved("Personal information saved.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Birth date" htmlFor="profile-birth-date" error={errors.birthDate?.message} required>
        <Input id="profile-birth-date" type="date" disabled={saving} {...register("birthDate")}/>
      </FormField>
      <FormField label="Birthplace" htmlFor="profile-birth-place" error={errors.birthPlace?.message}>
        <Input id="profile-birth-place" maxLength={200} disabled={saving} {...register("birthPlace")}/>
      </FormField>
      <FormField label="Sex" htmlFor="profile-sex" error={errors.sexCode?.message} required>
        <Select id="profile-sex" disabled={saving} {...register("sexCode")}>
          <option value="">Select sex</option>
          {SEX_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </Select>
      </FormField>
      <FormField label="Civil status" htmlFor="profile-civil-status" error={errors.civilStatusCode?.message}>
        <Select id="profile-civil-status" disabled={saving} {...register("civilStatusCode")}>
          <option value="">Not specified</option>
          {CIVIL_STATUS_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </Select>
      </FormField>
      <FormField label="Citizenship" htmlFor="profile-citizenship" error={errors.citizenship?.message}
        description="3-letter country code, for example PHL.">
        <Input id="profile-citizenship" maxLength={3} placeholder="PHL" disabled={saving}
          {...register("citizenship")}/>
      </FormField>
      <FormField label="Blood type" htmlFor="profile-blood-type" error={errors.bloodType?.message}>
        <Select id="profile-blood-type" disabled={saving} {...register("bloodType")}>
          <option value="">Not specified</option>
          {BLOOD_TYPE_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </Select>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save personal information"/>
  </form>
}

export function ContactInformationForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeContactInformation | null }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toContactInformationPayload>) =>
    saveEmployeeContactInformation(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<ContactInformationFormInput>({
    resolver: zodResolver(contactInformationFormSchema),
    defaultValues: {
      personalEmail: record?.personalEmail ?? "",
      mobileNumber: record?.mobileNumber ?? "",
      telephoneNumber: record?.telephoneNumber ?? "",
    },
  })

  async function submit(values: ContactInformationFormInput) {
    try {
      await mutation.mutateAsync(toContactInformationPayload(values, record?.rowVersion))
      onSaved("Contact information saved.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="space-y-3 rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">
        Enter at least one personal contact detail. Personal contact information is separate from the work email and
        work phone on the employee master record.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Personal email" htmlFor="profile-personal-email"
          error={errors.personalEmail?.message} className="sm:col-span-2">
          <Input id="profile-personal-email" type="email" maxLength={254} disabled={saving}
            {...register("personalEmail")}/>
        </FormField>
        <FormField label="Mobile number" htmlFor="profile-mobile-number" error={errors.mobileNumber?.message}>
          <Input id="profile-mobile-number" maxLength={30} placeholder="+63 917 555 0100" disabled={saving}
            {...register("mobileNumber")}/>
        </FormField>
        <FormField label="Telephone number" htmlFor="profile-telephone-number"
          error={errors.telephoneNumber?.message}>
          <Input id="profile-telephone-number" maxLength={30} placeholder="(032) 255-0100" disabled={saving}
            {...register("telephoneNumber")}/>
        </FormField>
      </div>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save contact information"/>
  </form>
}

export function AddressForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeAddress }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toAddressPayload>) =>
    record
      ? updateEmployeeAddress(employeeId, record.id, payload)
      : createEmployeeAddress(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<AddressFormInput>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: {
      addressType: record?.addressType ?? "Residential",
      addressLine1: record?.addressLine1 ?? "",
      addressLine2: record?.addressLine2 ?? "",
      barangay: record?.barangay ?? "",
      city: record?.city ?? "",
      province: record?.province ?? "",
      postalCode: record?.postalCode ?? "",
      country: record?.country ?? "Philippines",
    },
  })

  async function submit(values: AddressFormInput) {
    try {
      await mutation.mutateAsync(toAddressPayload(values, record?.rowVersion))
      onSaved(record ? "Address updated." : "Address added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Address type" htmlFor="profile-address-type" error={errors.addressType?.message} required
        description="One residential, permanent and mailing address can be recorded per employee.">
        <Select id="profile-address-type" disabled={saving} {...register("addressType")}>
          <option value="">Select address type</option>
          {ADDRESS_TYPE_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </Select>
      </FormField>
      <FormField label="Country" htmlFor="profile-address-country" error={errors.country?.message}>
        <Input id="profile-address-country" maxLength={100} disabled={saving} {...register("country")}/>
      </FormField>
      <FormField label="Address line 1" htmlFor="profile-address-line1" error={errors.addressLine1?.message} required
        className="sm:col-span-2">
        <Input id="profile-address-line1" maxLength={200} disabled={saving} {...register("addressLine1")}/>
      </FormField>
      <FormField label="Address line 2" htmlFor="profile-address-line2" error={errors.addressLine2?.message}
        className="sm:col-span-2">
        <Input id="profile-address-line2" maxLength={200} disabled={saving} {...register("addressLine2")}/>
      </FormField>
      <FormField label="Barangay" htmlFor="profile-address-barangay" error={errors.barangay?.message}>
        <Input id="profile-address-barangay" maxLength={100} disabled={saving} {...register("barangay")}/>
      </FormField>
      <FormField label="City or municipality" htmlFor="profile-address-city" error={errors.city?.message} required>
        <Input id="profile-address-city" maxLength={100} disabled={saving} {...register("city")}/>
      </FormField>
      <FormField label="Province" htmlFor="profile-address-province" error={errors.province?.message} required>
        <Input id="profile-address-province" maxLength={100} disabled={saving} {...register("province")}/>
      </FormField>
      <FormField label="Postal code" htmlFor="profile-address-postal-code" error={errors.postalCode?.message}>
        <Input id="profile-address-postal-code" maxLength={10} disabled={saving} {...register("postalCode")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save address"/>
  </form>
}

export function EmergencyContactForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeEmergencyContact }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toEmergencyContactPayload>) =>
    record
      ? updateEmployeeEmergencyContact(employeeId, record.id, payload)
      : createEmployeeEmergencyContact(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<EmergencyContactFormInput>({
    resolver: zodResolver(emergencyContactFormSchema),
    defaultValues: {
      fullName: record?.fullName ?? "",
      relationship: record?.relationship ?? "",
      contactNumber: record?.contactNumber ?? "",
      address: record?.address ?? "",
    },
  })

  async function submit(values: EmergencyContactFormInput) {
    try {
      await mutation.mutateAsync(toEmergencyContactPayload(values, record?.rowVersion))
      onSaved(record ? "Emergency contact updated." : "Emergency contact added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Full name" htmlFor="profile-emergency-name" error={errors.fullName?.message} required>
        <Input id="profile-emergency-name" maxLength={200} disabled={saving} {...register("fullName")}/>
      </FormField>
      <FormField label="Relationship" htmlFor="profile-emergency-relationship"
        error={errors.relationship?.message} required>
        <Input id="profile-emergency-relationship" maxLength={100} disabled={saving} {...register("relationship")}/>
      </FormField>
      <FormField label="Contact number" htmlFor="profile-emergency-phone" error={errors.contactNumber?.message}
        required>
        <Input id="profile-emergency-phone" maxLength={30} disabled={saving} {...register("contactNumber")}/>
      </FormField>
      <FormField label="Address" htmlFor="profile-emergency-address" error={errors.address?.message}
        className="sm:col-span-2">
        <textarea id="profile-emergency-address" rows={2} maxLength={500} disabled={saving}
          className={textareaClass} {...register("address")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save emergency contact"/>
  </form>
}

export function FamilyMemberForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeFamilyMember }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toFamilyMemberPayload>) =>
    record
      ? updateEmployeeFamilyMember(employeeId, record.id, payload)
      : createEmployeeFamilyMember(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<FamilyMemberFormInput>({
    resolver: zodResolver(familyMemberFormSchema),
    defaultValues: {
      fullName: record?.fullName ?? "",
      relationship: record?.relationship ?? "",
      dateOfBirth: record?.dateOfBirth ?? "",
      sexCode: record?.sexCode ?? "",
      occupation: record?.occupation ?? "",
      employer: record?.employer ?? "",
      contactNumber: record?.contactNumber ?? "",
      isDependent: record?.isDependent ?? false,
    },
  })

  async function submit(values: FamilyMemberFormInput) {
    try {
      await mutation.mutateAsync(toFamilyMemberPayload(values, record?.rowVersion))
      onSaved(record ? "Family member updated." : "Family member added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Full name" htmlFor="profile-family-name" error={errors.fullName?.message} required>
        <Input id="profile-family-name" maxLength={200} disabled={saving} {...register("fullName")}/>
      </FormField>
      <FormField label="Relationship" htmlFor="profile-family-relationship"
        error={errors.relationship?.message} required
        description="Only one spouse can be recorded for an employee.">
        <Select id="profile-family-relationship" disabled={saving} {...register("relationship")}>
          <option value="">Select relationship</option>
          {FAMILY_RELATIONSHIP_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </Select>
      </FormField>
      <FormField label="Date of birth" htmlFor="profile-family-birth-date" error={errors.dateOfBirth?.message}>
        <Input id="profile-family-birth-date" type="date" disabled={saving} {...register("dateOfBirth")}/>
      </FormField>
      <FormField label="Sex" htmlFor="profile-family-sex" error={errors.sexCode?.message}>
        <Select id="profile-family-sex" disabled={saving} {...register("sexCode")}>
          <option value="">Not specified</option>
          {SEX_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </Select>
      </FormField>
      <FormField label="Occupation" htmlFor="profile-family-occupation" error={errors.occupation?.message}>
        <Input id="profile-family-occupation" maxLength={100} disabled={saving} {...register("occupation")}/>
      </FormField>
      <FormField label="Employer" htmlFor="profile-family-employer" error={errors.employer?.message}>
        <Input id="profile-family-employer" maxLength={200} disabled={saving} {...register("employer")}/>
      </FormField>
      <FormField label="Contact number" htmlFor="profile-family-phone" error={errors.contactNumber?.message}>
        <Input id="profile-family-phone" maxLength={30} disabled={saving} {...register("contactNumber")}/>
      </FormField>
      <div className="flex items-end pb-1">
        <label className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Checkbox disabled={saving} {...register("isDependent")}/>
          Dependent
        </label>
      </div>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save family member"/>
  </form>
}

export function GovernmentIdentificationForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeGovernmentIdentification }) {
  const mutation = useEmployeeProfileMutation(employeeId,
    (payload: ReturnType<typeof toGovernmentIdentificationPayload>) =>
      record
        ? updateEmployeeGovernmentIdentification(employeeId, record.id, payload)
        : createEmployeeGovernmentIdentification(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<GovernmentIdentificationFormInput>({
    resolver: zodResolver(governmentIdentificationFormSchema),
    defaultValues: {
      idType: record?.idType ?? "",
      // Masked numbers must be re-entered in full before the server will accept an update.
      number: record && !record.isMasked ? record.number : "",
      issueDate: record?.issueDate ?? "",
      expiryDate: record?.expiryDate ?? "",
    },
  })

  async function submit(values: GovernmentIdentificationFormInput) {
    try {
      await mutation.mutateAsync(toGovernmentIdentificationPayload(values, record?.rowVersion))
      onSaved(record ? "Government identification updated." : "Government identification added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="space-y-3 rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">
        Official numbers accept digits with optional spaces or hyphens. Only one GSIS, SSS, PhilHealth, Pag-IBIG and
        TIN record can be recorded per employee; multiple other identifications may be recorded when their numbers
        differ.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Identification type" htmlFor="profile-government-type"
          error={errors.idType?.message} required>
          <Select id="profile-government-type" disabled={saving} {...register("idType")}>
            <option value="">Select identification type</option>
            {GOVERNMENT_ID_TYPE_OPTIONS.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Identification number" htmlFor="profile-government-number"
          error={errors.number?.message} required
          description={record?.isMasked
            ? "The current number is masked. Enter the full identification number to save changes."
            : "GSIS: 11 digits · SSS: 10 digits · PhilHealth/Pag-IBIG: 12 digits · TIN: 9 or 12 digits."}>
          <Input id="profile-government-number" maxLength={30} disabled={saving}
            autoComplete="off" {...register("number")}/>
        </FormField>
        <FormField label="Issue date" htmlFor="profile-government-issue-date" error={errors.issueDate?.message}>
          <Input id="profile-government-issue-date" type="date" disabled={saving} {...register("issueDate")}/>
        </FormField>
        <FormField label="Expiry date" htmlFor="profile-government-expiry-date" error={errors.expiryDate?.message}>
          <Input id="profile-government-expiry-date" type="date" disabled={saving} {...register("expiryDate")}/>
        </FormField>
      </div>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save government identification"/>
  </form>
}
