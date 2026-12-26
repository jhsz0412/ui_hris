import { z } from "zod"

export const SEX_OPTIONS = [
  { value: "M", label: "Male" },
  { value: "F", label: "Female" },
]

export const CIVIL_STATUS_OPTIONS = [
  { value: "S", label: "Single" },
  { value: "M", label: "Married" },
  { value: "W", label: "Widowed" },
  { value: "D", label: "Divorced" },
  { value: "SEP", label: "Separated" },
  { value: "A", label: "Annulled" },
]

export const BLOOD_TYPE_OPTIONS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
  .map(value => ({ value, label: value }))

export const ADDRESS_TYPE_OPTIONS = ["Residential", "Permanent", "Mailing"]
  .map(value => ({ value, label: value }))

export const FAMILY_RELATIONSHIP_OPTIONS = ["Spouse", "Parent", "Child", "Sibling", "Other"]
  .map(value => ({ value, label: value }))

export const GOVERNMENT_ID_TYPE_OPTIONS = ["GSIS", "SSS", "PhilHealth", "Pag-IBIG", "TIN", "Other"]
  .map(value => ({ value, label: value }))

export function optionLabel(options: { value: string; label: string }[], value?: string | null): string {
  if (!value) return "—"
  return options.find(option => option.value === value)?.label ?? value
}

const auditFields = {
  createdAtUtc: z.string(),
  updatedAtUtc: z.string().nullable().optional(),
  createdByUserId: z.string().nullable().optional(),
  updatedByUserId: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
}

export const employeePersonalInformationSchema = z.object({
  birthDate: z.string(),
  birthPlace: z.string().nullable().optional(),
  sexCode: z.string(),
  civilStatusCode: z.string().nullable().optional(),
  citizenship: z.string().nullable().optional(),
  bloodType: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeePersonalInformation = z.infer<typeof employeePersonalInformationSchema>

export const employeeContactInformationSchema = z.object({
  personalEmail: z.string().nullable().optional(),
  mobileNumber: z.string().nullable().optional(),
  telephoneNumber: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeContactInformation = z.infer<typeof employeeContactInformationSchema>

export const employeeAddressSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  addressType: z.string(),
  addressLine1: z.string(),
  addressLine2: z.string().nullable().optional(),
  barangay: z.string().nullable().optional(),
  city: z.string(),
  province: z.string(),
  postalCode: z.string().nullable().optional(),
  country: z.string(),
  ...auditFields,
})
export type EmployeeAddress = z.infer<typeof employeeAddressSchema>

export const employeeEmergencyContactSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  fullName: z.string(),
  relationship: z.string(),
  contactNumber: z.string(),
  address: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeEmergencyContact = z.infer<typeof employeeEmergencyContactSchema>

export const employeeFamilyMemberSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  fullName: z.string(),
  relationship: z.string(),
  dateOfBirth: z.string().nullable().optional(),
  sexCode: z.string().nullable().optional(),
  occupation: z.string().nullable().optional(),
  employer: z.string().nullable().optional(),
  contactNumber: z.string().nullable().optional(),
  isDependent: z.boolean().default(false),
  ...auditFields,
})
export type EmployeeFamilyMember = z.infer<typeof employeeFamilyMemberSchema>

export const employeeGovernmentIdentificationSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  idType: z.string(),
  number: z.string(),
  isMasked: z.boolean().default(false),
  issueDate: z.string().nullable().optional(),
  expiryDate: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeGovernmentIdentification = z.infer<typeof employeeGovernmentIdentificationSchema>

export const employeeProfileSchema = z.object({
  employeeId: z.string(),
  isArchived: z.boolean().default(false),
  identifiersMasked: z.boolean().default(false),
  personalInformation: employeePersonalInformationSchema.nullable().optional(),
  contactInformation: employeeContactInformationSchema.nullable().optional(),
  addresses: z.array(employeeAddressSchema).default([]),
  emergencyContacts: z.array(employeeEmergencyContactSchema).default([]),
  familyMembers: z.array(employeeFamilyMemberSchema).default([]),
  governmentIdentifications: z.array(employeeGovernmentIdentificationSchema).default([]),
})
export type EmployeeProfile = z.infer<typeof employeeProfileSchema>

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/
const phonePattern = /^[0-9+()\-.\s]{5,30}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isValidDateOnly(value: string): boolean {
  if (!dateOnlyPattern.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
}

function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10)
}

const optionalDate = z.string().trim()
  .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid date.")

const optionalPhone = (label: string) => z.string().trim()
  .max(30, "Use 30 characters or fewer.")
  .refine(value => value.length === 0 || phonePattern.test(value), `Enter a valid ${label}.`)

export const personalInformationFormSchema = z.object({
  birthDate: z.string().trim()
    .min(1, "Enter the birth date.")
    .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid date.")
    .refine(value => !isValidDateOnly(value) || value <= todayDateOnly(), "Birth date cannot be in the future."),
  birthPlace: z.string().trim().max(200, "Use 200 characters or fewer."),
  sexCode: z.string().trim().refine((value: string): boolean => value === "M" || value === "F", "Select a sex."),
  civilStatusCode: z.string().trim().refine(
    value => value === "" || CIVIL_STATUS_OPTIONS.some(option => option.value === value),
    "Select a valid civil status.",
  ),
  citizenship: z.string().trim().max(3, "Use 3 characters or fewer.")
    .refine(value => value.length === 0 || /^[A-Za-z]{3}$/.test(value), "Enter a 3-letter country code."),
  bloodType: z.string().trim().refine(
    value => value === "" || BLOOD_TYPE_OPTIONS.some(option => option.value === value),
    "Select a valid blood type.",
  ),
})
export type PersonalInformationFormInput = z.infer<typeof personalInformationFormSchema>

export const contactInformationFormSchema = z.object({
  personalEmail: z.string().trim().max(254, "Use 254 characters or fewer.")
    .refine(value => value.length === 0 || emailPattern.test(value), "Enter a valid personal email address."),
  mobileNumber: optionalPhone("mobile number"),
  telephoneNumber: optionalPhone("telephone number"),
}).superRefine((value, context) => {
  if (!value.personalEmail && !value.mobileNumber && !value.telephoneNumber) {
    context.addIssue({
      code: "custom", path: ["personalEmail"], message: "Enter at least one personal contact detail.",
    })
  }
})
export type ContactInformationFormInput = z.infer<typeof contactInformationFormSchema>

export const addressFormSchema = z.object({
  addressType: z.string().trim().refine(
    value => ADDRESS_TYPE_OPTIONS.some(option => option.value === value), "Select an address type.",
  ),
  addressLine1: z.string().trim().min(1, "Enter address line 1.").max(200, "Use 200 characters or fewer."),
  addressLine2: z.string().trim().max(200, "Use 200 characters or fewer."),
  barangay: z.string().trim().max(100, "Use 100 characters or fewer."),
  city: z.string().trim().min(1, "Enter the city or municipality.").max(100, "Use 100 characters or fewer."),
  province: z.string().trim().min(1, "Enter the province.").max(100, "Use 100 characters or fewer."),
  postalCode: z.string().trim().max(10, "Use 10 characters or fewer.")
    .refine(value => value.length === 0 || /^[0-9]{3,10}$/.test(value), "Enter 3 to 10 digits."),
  country: z.string().trim().max(100, "Use 100 characters or fewer."),
})
export type AddressFormInput = z.infer<typeof addressFormSchema>

export const emergencyContactFormSchema = z.object({
  fullName: z.string().trim().min(1, "Enter the contact name.").max(200, "Use 200 characters or fewer."),
  relationship: z.string().trim().min(1, "Enter the relationship.").max(100, "Use 100 characters or fewer."),
  contactNumber: z.string().trim().min(1, "Enter the contact number.").max(30, "Use 30 characters or fewer.")
    .refine(value => value.length === 0 || phonePattern.test(value), "Enter a valid contact number."),
  address: z.string().trim().max(500, "Use 500 characters or fewer."),
})
export type EmergencyContactFormInput = z.infer<typeof emergencyContactFormSchema>

export const familyMemberFormSchema = z.object({
  fullName: z.string().trim().min(1, "Enter the family member's name.").max(200, "Use 200 characters or fewer."),
  relationship: z.string().trim().refine(
    value => FAMILY_RELATIONSHIP_OPTIONS.some(option => option.value === value), "Select a relationship.",
  ),
  dateOfBirth: optionalDate.refine(
    value => !isValidDateOnly(value) || value <= todayDateOnly(), "Date of birth cannot be in the future.",
  ),
  sexCode: z.string().trim().refine(
    value => value === "" || SEX_OPTIONS.some(option => option.value === value), "Select a sex.",
  ),
  occupation: z.string().trim().max(100, "Use 100 characters or fewer."),
  employer: z.string().trim().max(200, "Use 200 characters or fewer."),
  contactNumber: optionalPhone("contact number"),
  isDependent: z.boolean(),
})
export type FamilyMemberFormInput = z.infer<typeof familyMemberFormSchema>

const officialIdRules: Record<string, { max: number; message: string }> = {
  GSIS: { max: 11, message: "GSIS number must contain 11 digits." },
  SSS: { max: 10, message: "SSS number must contain 10 digits." },
  PhilHealth: { max: 12, message: "PhilHealth number must contain 12 digits." },
  "Pag-IBIG": { max: 12, message: "Pag-IBIG number must contain 12 digits." },
  TIN: { max: 12, message: "TIN number must contain 9 or 12 digits." },
}

export const governmentIdentificationFormSchema = z.object({
  idType: z.string().trim().refine(
    value => GOVERNMENT_ID_TYPE_OPTIONS.some(option => option.value === value),
    "Select an identification type.",
  ),
  number: z.string().trim().min(1, "Enter the identification number.").max(30, "Use 30 characters or fewer."),
  issueDate: optionalDate,
  expiryDate: optionalDate,
}).superRefine((value, context) => {
  const compact = value.number.replace(/[\s-]/g, "")
  if (value.idType === "Other") {
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]{2,29}$/.test(value.number)) {
      context.addIssue({
        code: "custom", path: ["number"],
        message: "Other identification number must contain 3 to 30 letters, digits, spaces or hyphens.",
      })
    }
  } else if (value.idType && officialIdRules[value.idType]) {
    const rule = officialIdRules[value.idType]
    const digitsValid = value.idType === "TIN"
      ? /^[0-9]{9}$/.test(compact) || /^[0-9]{12}$/.test(compact)
      : new RegExp(`^[0-9]{${rule.max}}$`).test(compact)
    if (!digitsValid) {
      context.addIssue({ code: "custom", path: ["number"], message: rule.message })
    }
  }
  if (isValidDateOnly(value.issueDate) && isValidDateOnly(value.expiryDate) &&
      value.expiryDate < value.issueDate) {
    context.addIssue({
      code: "custom", path: ["expiryDate"], message: "Expiry date cannot precede the issue date.",
    })
  }
})
export type GovernmentIdentificationFormInput = z.infer<typeof governmentIdentificationFormSchema>

const optionalText = (value: string) => value.trim() || null
const trimmed = (value: string) => value.trim()

export type PersonalInformationPayload = {
  birthDate: string
  birthPlace: string | null
  sexCode: string
  civilStatusCode: string | null
  citizenship: string | null
  bloodType: string | null
  rowVersion?: string
}

export function toPersonalInformationPayload(
  values: PersonalInformationFormInput,
  rowVersion?: string,
): PersonalInformationPayload {
  return {
    birthDate: trimmed(values.birthDate),
    birthPlace: optionalText(values.birthPlace),
    sexCode: trimmed(values.sexCode).toUpperCase(),
    civilStatusCode: optionalText(values.civilStatusCode),
    citizenship: optionalText(values.citizenship)?.toUpperCase() ?? null,
    bloodType: optionalText(values.bloodType),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type ContactInformationPayload = {
  personalEmail: string | null
  mobileNumber: string | null
  telephoneNumber: string | null
  rowVersion?: string
}

export function toContactInformationPayload(
  values: ContactInformationFormInput,
  rowVersion?: string,
): ContactInformationPayload {
  return {
    personalEmail: optionalText(values.personalEmail),
    mobileNumber: optionalText(values.mobileNumber),
    telephoneNumber: optionalText(values.telephoneNumber),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type AddressPayload = {
  addressType: string
  addressLine1: string
  addressLine2: string | null
  barangay: string | null
  city: string
  province: string
  postalCode: string | null
  country: string | null
  rowVersion?: string
}

export function toAddressPayload(values: AddressFormInput, rowVersion?: string): AddressPayload {
  return {
    addressType: trimmed(values.addressType),
    addressLine1: trimmed(values.addressLine1),
    addressLine2: optionalText(values.addressLine2),
    barangay: optionalText(values.barangay),
    city: trimmed(values.city),
    province: trimmed(values.province),
    postalCode: optionalText(values.postalCode),
    country: optionalText(values.country),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type EmergencyContactPayload = {
  fullName: string
  relationship: string
  contactNumber: string
  address: string | null
  rowVersion?: string
}

export function toEmergencyContactPayload(
  values: EmergencyContactFormInput,
  rowVersion?: string,
): EmergencyContactPayload {
  return {
    fullName: trimmed(values.fullName),
    relationship: trimmed(values.relationship),
    contactNumber: trimmed(values.contactNumber),
    address: optionalText(values.address),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type FamilyMemberPayload = {
  fullName: string
  relationship: string
  dateOfBirth: string | null
  sexCode: string | null
  occupation: string | null
  employer: string | null
  contactNumber: string | null
  isDependent: boolean
  rowVersion?: string
}

export function toFamilyMemberPayload(
  values: FamilyMemberFormInput,
  rowVersion?: string,
): FamilyMemberPayload {
  return {
    fullName: trimmed(values.fullName),
    relationship: trimmed(values.relationship),
    dateOfBirth: optionalText(values.dateOfBirth),
    sexCode: optionalText(values.sexCode),
    occupation: optionalText(values.occupation),
    employer: optionalText(values.employer),
    contactNumber: optionalText(values.contactNumber),
    isDependent: values.isDependent,
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type GovernmentIdentificationPayload = {
  idType: string
  number: string
  issueDate: string | null
  expiryDate: string | null
  rowVersion?: string
}

export function toGovernmentIdentificationPayload(
  values: GovernmentIdentificationFormInput,
  rowVersion?: string,
): GovernmentIdentificationPayload {
  return {
    idType: trimmed(values.idType),
    number: trimmed(values.number),
    issueDate: optionalText(values.issueDate),
    expiryDate: optionalText(values.expiryDate),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}
